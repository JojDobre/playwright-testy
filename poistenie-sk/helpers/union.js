// =============================================================
// Kalkulačka Union – https://www.union.sk/cestovne-poistenie-online/
// (UniTravel krátkodobé cestovné poistenie)
// =============================================================
//
// Ako sa scenár z poistenie.sk prevedie na Union:
//   krajina     → „Vyberte krajinu“ (názov podľa ALIASY)
//   zóna        → rovnaká zóna v tom istom zozname: „Európa“, „Svet“,
//                 „Svet bez vybraných krajín“ (= celý svet okrem USA a Kanady)
//   termín      → kalendár „Kedy cestujete?“ (zajtra … zajtra + dni − 1)
//   účel        → Dovolenka / Práca (+ Manuálna / Nemanuálna práca pri osobe)
//   osoby       → Dospelý 31–69 / Mladý dospelý 16–30 / Dieťa 0–15 / Senior 70+
//   šport       → „Rizikový šport“ pri každej osobe (pomer cien sedí s poistenie.sk)
//   doprava     → Auto (cenu neovplyvňuje)
//
// ČO SA POROVNÁVA
// Na poistenie.sk je Union „stavebnica“: karta UniTravel krátkodobé má výber
// krytia liečebných nákladov (100 000 € / 250 000 € / 350 000 € / 1 000 000 € /
// skutočne vzniknuté náklady) a cena je cena LIEČEBNÝCH NÁKLADOV.
// Web Union predáva balíky Klasik / Komfort / Premium, ktoré obsahujú
// liečebné náklady 250 000 € / 1 000 000 € / neobmedzené + ďalšie riziká.
// Cenu samotných liečebných nákladov v balíku vracia web Union vo svojej
// odpovedi (calculate-packages) – tú porovnávame s kartou na poistenie.sk
// prepnutou na rovnaké krytie. Celkové ceny balíkov sa len zapíšu.
// 100 000 € a 350 000 € web Union nemá → zapíše sa „web nemá“.
//
// RODINA
// Union dáva rodine zľavu 15 % z ceny KAŽDEJ osoby (zaokrúhlenej na centy).
// Prepínač „Ste rodina?“ však web Union ukazuje len maklérom / call centru,
// bežnému klientovi nie (v kóde webu: isDirect || isClient → skryté).
// Pri rodinnom scenári preto test zoberie z odpovede webu cenu liečebných
// nákladov každej osoby, odráta 15 % a sčíta. Či ide o rodinu, rozhoduje
// rovnaké pravidlo ako na webe Union (RODINA_UNION nižšie).
//
// Celoročné poistenie má na webe Union vlastnú stránku → helpers/union-rocne.js

const { test, expect } = require('@playwright/test');
const { cenaVCentoch, terminCesty, normalizuj } = require('./kalkulacka');
const rocne = require('./union-rocne');

const URL = 'https://www.union.sk/cestovne-poistenie-online/';
const PRODUKT = 'UniTravel krátkodobé cestovné poistenie';
const MAX_OSOB = 11;

const ZONY = { 252: 'Európa', 253: 'Svet', 254: 'Svet bez vybraných krajín' };
// názov na poistenie.sk → názov na webe Union
const ALIASY = {
  'Česká republika': 'Česko',
  'Veľká Británia': 'Spojené kráľovstvo',
  'USA': 'Spojené štáty americké',
  'Srílanka': 'Srí Lanka',
  'Ruská federácia (Rusko) - Európska časť': 'Rusko - európska časť',
  'Ruská federácia (Rusko) - Neeurópska časť': 'Rusko - ázijská časť',
};

// Krytie liečebných nákladov: kód z webu Union → názov (na karte poistenie.sk
// je možnosť bez „Liečebné náklady“: „do 250 000 €“, „skutočne vzniknuté náklady“)
const KRYTIE = {
  COVERAGE_100000: 'Liečebné náklady do 100 000 €',
  COVERAGE_250000: 'Liečebné náklady do 250 000 €',
  COVERAGE_350000: 'Liečebné náklady do 350 000 €',
  COVERAGE_1000000: 'Liečebné náklady do 1 000 000 €',
  INDEFINITE: 'Liečebné náklady – skutočne vzniknuté náklady',
};
const KRYTIE_NA_WEBE = ['COVERAGE_250000', 'COVERAGE_1000000', 'INDEFINITE'];
const RODINNA_ZLAVA = 15; // %

// Pravidlo webu Union (isFamilyTravelAvailable): kedy je cesta „rodina“.
// Len dovolenka, bez seniorov 70+.
function rodinaUnion(scenar) {
  if (scenar.ucel !== 1) return false;
  const [[, a], [, u], [, d], [, s]] = skupiny(scenar.veky);
  if (s > 0) return false;
  return [
    (d > 0 || u > 0) && a > 0 && a <= 2, // rodičia s deťmi
    d > 0 && u > 0 && !a,               // mladí dospelí s deťmi
    u > 1 && !d && !a,                  // mladí dospelí so staršími deťmi
    a === 1 && u === 1 && d > 0,
    d >= 2 && !u && !a,
    a === 2 && !u && !d,                // pár dospelých
    u === 2 && !a && !d,                // pár mladých dospelých
    a === 1 && u === 1,
  ].some(Boolean);
}

// cena osoby v centoch → cena po rodinnej zľave (zaokrúhlená na centy)
const poZlave = centy => Math.floor((centy * (100 - RODINNA_ZLAVA) + 50) / 100);

// Povolený rozdiel (centy): Union počíta rodinnú zľavu z nezaokrúhlenej ceny osoby,
// web vracia zaokrúhlenú → pri rodine môže vyjsť o cent na osobu inak.
const tolerancia = scenar => (scenar.typCesty === 1 && scenar.rodina && rodinaUnion(scenar) ? scenar.veky.length : 0);

const BALIK = { zah_a: 'Klasik', zah_b: 'Komfort', zah_c: 'Premium' };

// „UniTravel krátkodobé cestovné poistenie (liečebné náklady do 250 000 €)“
const nazovProduktu = krytie => `${PRODUKT} (${KRYTIE[krytie].replace(/^Liečebné náklady/, 'liečebné náklady')})`;
const ZAKLADNY_KLUC = normalizuj(PRODUKT);

function krajina(scenar) {
  const { zona, nazov } = scenar.destinacia;
  return zona ? ZONY[zona] : (ALIASY[nazov] ?? nazov);
}

// Čo Union online nevie vypočítať → kalkulačka sa preskočí s týmto dôvodom
function nepodporovane(scenar) {
  if (scenar.typCesty === 2) return rocne.nepodporovane(scenar);
  if (scenar.destinacia.nazov === 'Slovensko') return 'Union má pre Slovensko iné balíky (hory / mimo hôr) – zatiaľ sa neporovnáva';
  if (scenar.destinacia.zona && !ZONY[scenar.destinacia.zona]) return `zóna ${scenar.destinacia.zona} na webe Union nie je`;
  if (scenar.veky.length > MAX_OSOB) return `Union online poistí najviac ${MAX_OSOB} osôb`;
  if (scenar.ucel !== 1 && scenar.veky.some(v => v < 16)) return 'Union pri pracovnej ceste neponúka deti';
  return null;
}

// Riadok poistenie.sk, ktorý web Union nemá (100 000 € je len na poistenie.sk)
function nemaNaWebe(kluc) {
  return kluc === ZAKLADNY_KLUC
    ? 'web Union má liečebné náklady od 250 000 € (Klasik) – 100 000 € sa nedá porovnať'
    : null;
}

// d.m.yyyy → yyyy-mm-dd
const iso = d => d.split('.').reverse().map(x => x.padStart(2, '0')).join('-');

async function klikniDen(page, datum) {
  // bunka z vedľajšieho mesiaca (bez dp__pointer) sa nedá kliknúť
  const den = page.locator(`[data-test-id="dp-${datum}"]:has(.dp__pointer)`).first();
  for (let i = 0; i < 14 && !(await den.isVisible().catch(() => false)); i++) {
    await page.getByRole('button', { name: 'Next month' }).first().click();
  }
  await den.click();
}

function skupiny(veky) {
  return [
    ['ADULT', veky.filter(v => v >= 31 && v <= 69).length],
    ['YOUNG_ADULT', veky.filter(v => v >= 16 && v <= 30).length],
    ['CHILD', veky.filter(v => v <= 15).length],
    ['SENIOR', veky.filter(v => v >= 70).length],
  ];
}

const aktivita = scenar =>
  scenar.ucel === 2 ? 'Nemanuálna práca'
  : scenar.ucel === 4 ? 'Manuálna práca'
  : scenar.sport ? 'Rizikový šport'
  : null; // predvolené „Turista + rekreačný šport“

// -------------------------------------------------------------
// Vyplnenie kroku 1 a výpočet
// -------------------------------------------------------------

async function vyplnUnion(page, scenar) {
  const { odchod, prichod } = terminCesty(scenar.dni);

  await test.step('Otvorenie kalkulačky Union', async () => {
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await expect(page.getByPlaceholder('Vyberte krajinu')).toBeVisible({ timeout: 30_000 });
    // Cookie lišta (ak sa zobrazí) môže prekryť tlačidlá
    await page.locator('#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll, button:has-text("Povoliť všetky")')
      .first().click({ timeout: 5_000 }).catch(() => {});
  });

  await test.step(`Krajina / zóna: ${krajina(scenar)}`, async () => {
    const pole = page.getByPlaceholder('Vyberte krajinu');
    await pole.click();
    // vyhľadávanie Union nezvládne medzeru – píše sa len prvé slovo
    await pole.fill(krajina(scenar).split(' ')[0]);
    const nazov = new RegExp(`^\\s*${krajina(scenar).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i');
    await page.getByRole('option', { name: nazov }).locator('visible=true').first()
      .click({ timeout: 15_000 })
      .catch(() => { throw new Error(`Union nemá v zozname krajinu „${krajina(scenar)}“ (doplň ALIASY v helpers/union.js)`); });
  });

  await test.step('Doprava: Auto', () => page.locator('button', { hasText: /^\s*Auto\s*$/ }).click());

  await test.step(`Termín: ${odchod} – ${prichod}`, async () => {
    await page.locator('#travel-date-range').click();
    await klikniDen(page, iso(odchod));
    await klikniDen(page, iso(prichod));
    await page.locator('button', { hasText: 'Potvrdiť' }).click();
    await expect(page.getByText(new RegExp(`Dĺžka vášho poistenia je ${scenar.dni} d`))).toBeVisible();
  });

  await test.step(`Účel: ${scenar.ucel === 1 ? 'Dovolenka' : 'Práca'}`, async () => {
    // Skrytý radio button sa niekedy kliknutím neprepne (stránka ešte dobieha) →
    // klikne sa na viditeľnú dlaždicu a skúša sa znova, kým nie je vybraný
    const radio = page.locator(`input[value="${scenar.ucel === 1 ? 'HOLIDAY' : 'BUSINESS_TRIP'}"]`);
    const dlazdica = page.locator('label').filter({ has: radio });
    await expect(async () => {
      if (!(await radio.isChecked())) await dlazdica.click({ timeout: 3_000 });
      await expect(radio).toBeChecked({ timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
  });

  await test.step(`Osoby: ${scenar.veky.join(', ')} r.`, async () => {
    for (const [skupina, pocet] of skupiny(scenar.veky)) {
      const pole = page.locator(`[data-cy="people-counter-${skupina}"] input`);
      if (!pocet && !(await pole.count())) continue; // pri práci nie je „Dieťa“
      await pole.fill(String(pocet));
    }
    await page.keyboard.press('Tab');
    await expect(page.getByText(new RegExp(`Poistenie uzatvárate pre ${scenar.veky.length} os`))).toBeVisible();
  });

  const akt = aktivita(scenar);
  if (akt) {
    await test.step(`Plánovaná aktivita: ${akt}`, async () => {
      const vybery = page.getByRole('combobox', { name: 'Plánovaná aktivita' });
      await expect(vybery).toHaveCount(scenar.veky.length);
      for (let i = 0; i < scenar.veky.length; i++) {
        await vybery.nth(i).click();
        await page.getByRole('option', { name: akt, exact: true }).locator('visible=true').first().click();
        await expect(vybery.nth(i)).toHaveValue(akt);
      }
    });
  }
}

async function vypocitajUnion(page, scenar) {
  if (scenar.typCesty === 2) return rocne.vypocitajUnionRocne(page, scenar);
  await test.step('Union – vyplnenie kalkulačky', () => vyplnUnion(page, scenar));

  return test.step('Union – ceny balíkov', async () => {
    const odpoved = page.waitForResponse(r => r.url().includes('/ukcp-api/contract/calculate-packages'), { timeout: 60_000 });
    await page.locator('button', { hasText: 'Zobraziť ponuku poistenia' }).click();
    const data = await (await odpoved).json();
    await expect(page.getByText('Vyberte si balík')).toBeVisible({ timeout: 30_000 });

    const ceny = {};
    const balicky = [];
    const rodina = scenar.rodina && rodinaUnion(scenar);
    for (const variant of data.variants ?? []) {
      const poistenie = variant.model.insurance;
      const ln = poistenie.additionalInsurance?.medicalExpensesAbroad;
      const nazovBaliku = BALIK[variant.id] ?? variant.id;
      balicky.push(`${nazovBaliku} ${String(poistenie.discountPrice).replace('.', ',')} €`);
      if (!ln?.active || !KRYTIE_NA_WEBE.includes(ln.coverage)) continue;
      let cena = Math.round(ln.discountPrice * 100);
      if (rodina) {
        // rodinná zľava sa počíta z ceny každej osoby zvlášť
        const osoby = (variant.model.insuredPerson ?? [])
          .map(o => o.additionalInsurance?.medicalExpensesAbroad?.discountPrice);
        expect(osoby.length && osoby.every(c => c != null),
          'Union: web nevrátil cenu liečebných nákladov pre každú osobu (potrebné pre rodinnú zľavu)').toBeTruthy();
        cena = osoby.reduce((sucet, c) => sucet + poZlave(Math.round(c * 100)), 0);
      }
      ceny[normalizuj(nazovProduktu(ln.coverage))] = cena;
    }

    // Celková cena balíka na stránke = cena z odpovede (kontrola, že čítame správnu kalkuláciu)
    for (const variant of data.variants ?? []) {
      const nazovBaliku = BALIK[variant.id];
      if (!nazovBaliku) continue;
      const text = await page.getByText(nazovBaliku, { exact: true }).first()
        .locator('xpath=following::*[contains(text(),"€")][1]').innerText().catch(() => null);
      expect.soft(cenaVCentoch(text), `Union: cena balíka ${nazovBaliku} na stránke = odpoveď webu`)
        .toBe(Math.round(variant.model.insurance.discountPrice * 100));
    }

    test.info().annotations.push({ type: 'poznámka', description:
      `Union web – balíky: ${balicky.join(' · ')}. Porovnáva sa cena liečebných nákladov z balíka.` });
    if (rodina) test.info().annotations.push({ type: 'poznámka', description:
      `Union: rodina – web Union bežnému klientovi rodinnú zľavu neponúka, cena liečebných nákladov je vypočítaná ` +
      `z cien jednotlivých osôb mínus ${RODINNA_ZLAVA} % (ako u Union pri „Ste rodina?“).` });
    else if (scenar.rodina) test.info().annotations.push({ type: 'varovanie', description:
      'Union: scenár je rodina, ale podľa pravidiel Union toto zloženie osôb rodinou nie je → porovnáva sa cena bez rodinnej zľavy.' });
    expect(Object.keys(ceny).length, 'Union: web nevrátil cenu liečebných nákladov').toBeGreaterThan(0);
    return ceny;
  });
}

// -------------------------------------------------------------
// poistenie.sk: karta Union prepnutá na krytie, ktoré má aj web Union
// -------------------------------------------------------------

async function doplnPoistenie(page, api) {
  // Zobrazená je len jedna karta – bežná alebo rodinná tarifa (helpers/kalkulacka.js → nastavRodinnuTarifu)
  let produktId = null;
  for (const v of api.ceny.values()) {
    if (v.typCesty !== 1 || normalizuj(v.produkt) !== ZAKLADNY_KLUC) continue;
    if (await page.locator(`article[data-test-id="Step2.CalculationResult.${v.produktId}"]`).count()) produktId = v.produktId;
  }
  if (!produktId) return [];
  const karta = page.locator(`article[data-test-id="Step2.CalculationResult.${produktId}"]`);
  const vyber = karta.locator(`[data-test-id="Step2.CalculationResult.${produktId}.BonusTier.plv"]`);
  const cena = karta.locator(`[data-test-id="Step2.CalculationResult.Price.${produktId}"]`);
  const povodne = await vyber.inputValue();
  const vysledok = [];

  const prepni = async (moznost) => {
    const odpoved = page.waitForResponse(r => r.url().includes(`/products/${produktId}/quotes`) && r.request().method() === 'POST',
      { timeout: 30_000 });
    await vyber.selectOption({ label: moznost.replace(/^Liečebné náklady( –)? /, '') });
    const telo = await (await odpoved).json();
    const centy = Math.round(telo.finalPrice * 100);
    await expect.poll(async () => cenaVCentoch(await cena.innerText()), { timeout: 15_000 }).toBe(centy);
    return centy;
  };

  await test.step('poistenie.sk – Union s krytím ako na webe Union', async () => {
    try {
      for (const krytie of KRYTIE_NA_WEBE) {
        vysledok.push({ produkt: nazovProduktu(krytie), cena: await prepni(KRYTIE[krytie]) });
      }
    } finally {
      await vyber.selectOption(povodne).catch(() => {});
    }
  });
  return vysledok;
}

// Produkty, ktorých cenu vie web Union (názvy ako v cenníku)
const NAZVY = KRYTIE_NA_WEBE.map(nazovProduktu);

module.exports = { NAZVY, rodinaUnion, tolerancia, vypocitajUnion, vyplnUnion, nepodporovane, nemaNaWebe, doplnPoistenie, PRODUKT };
