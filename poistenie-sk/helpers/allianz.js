// =============================================================
// Kalkulačka Allianz – https://online.allianz.sk/cestovne-poistenie/
// =============================================================
//
// Ako sa scenár z poistenie.sk prevedie na Allianz:
//   termín      → Začiatok / Koniec poistenia (d.m.yyyy)
//   celoročné   → prepínač „Celoročné poistenie“ (koniec Allianz doplní sám)
//   zóna        → Európa a Turecko / Celý svet okrem USA, Kanady a SR /
//                 Celý svet okrem SR (Slovensko → Slovensko (SR))
//   krajina     → Allianz krajinu nepozná, vyberá sa zóna, do ktorej patrí
//   osoby       → počty Dospelí (16–70 r.) / Deti (do 16 r.) / Seniori (71+ r.)
//   šport       → prepínač „Rizikové športy a činnosti“
//   kontakt     → Allianz bez mena a telefónu cenu neukáže (KONTAKT nižšie)
//
// Porovnáva sa „Celková cena“ balíčkov Max a Extra (Allianz zľavu neukazuje).
// Pozor: vyplnením kontaktu vznikne v Allianzi rozpracovaná ponuka.

const { test, expect } = require('@playwright/test');
const { cenaVCentoch, terminCesty } = require('./kalkulacka');

const URL = 'https://online.allianz.sk/cestovne-poistenie/';
const KONTAKT = { meno: 'Peter', priezvisko: 'Tester', telefon: '0915876345' };
const BALICKY = ['Max', 'Extra'];

const ZONA_EUROPA = 'Európa a Turecko';
const ZONA_SVET_BEZ_USA = 'Celý svet okrem USA, Kanady a SR';
const ZONA_SVET = 'Celý svet okrem SR';
const ZONA_SR = 'Slovensko (SR)';
const ZONY = { 252: ZONA_EUROPA, 253: ZONA_SVET, 254: ZONA_SVET_BEZ_USA };

// Krajiny zóny „Európa a Turecko“ (názvy ako na poistenie.sk)
const EUROPA = [
  'Albánsko', 'Andorra', 'Belgicko', 'Bielorusko', 'Bosna a Hercegovina', 'Bulharsko', 'Cyprus',
  'Česká republika', 'Čierna Hora', 'Dánsko', 'Estónsko', 'Fínsko', 'Francúzsko', 'Grécko',
  'Holandsko', 'Chorvátsko', 'Írsko', 'Island', 'Kosovo', 'Lichtenštajnsko', 'Litva', 'Lotyšsko',
  'Luxembursko', 'Maďarsko', 'Malta', 'Moldavsko', 'Monako', 'Nemecko', 'Nórsko', 'Poľsko',
  'Portugalsko', 'Rakúsko', 'Rumunsko', 'San Maríno', 'Severné Macedónsko', 'Slovinsko', 'Srbsko',
  'Španielsko', 'Švédsko', 'Švajčiarsko', 'Taliansko', 'Turecko', 'Ukrajina', 'Vatikán',
  'Veľká Británia',
];

function zona(scenar) {
  const { zona: idZony, nazov } = scenar.destinacia;
  if (idZony) return ZONY[idZony];
  if (nazov === 'Slovensko') return ZONA_SR;
  if (EUROPA.includes(nazov) || /Rusk.*Európska časť/.test(nazov)) return ZONA_EUROPA;
  if (['USA', 'Kanada'].includes(nazov)) return ZONA_SVET;
  return ZONA_SVET_BEZ_USA;
}

// Čo Allianz online nevie vypočítať → test sa preskočí s týmto dôvodom
// (rovnaké pravidlá hlási aj poistenie.sk API pri produktoch Allianz)
function nepodporovane(scenar) {
  if (scenar.ucel === 4) return 'Allianz nekryje manuálnu prácu (kalkulačka sa na účel cesty nepýta)';
  if (scenar.typCesty === 2 && scenar.veky.some(v => v >= 71)) return 'Allianz: celoročné poistenie sa nedá uzavrieť pre seniora (71+)';
  return null;
}

function pocty(veky) {
  return [
    { nazov: 'Dospelí', pocet: veky.filter(v => v >= 16 && v <= 70).length },
    { nazov: 'Deti', pocet: veky.filter(v => v < 16).length },
    { nazov: 'Seniori', pocet: veky.filter(v => v >= 71).length },
  ];
}

// Allianz počíta cenu cez POST …/Ipp/calculate – čakáme, kým dobehne
function sledujAllianz(page) {
  const stav = { cakajuce: 0 };
  const jeVypocet = r => r.method() === 'POST' && r.url().includes('/calculate');
  page.on('request', r => { if (jeVypocet(r)) stav.cakajuce++; });
  page.on('requestfinished', r => { if (jeVypocet(r)) stav.cakajuce--; });
  page.on('requestfailed', r => { if (jeVypocet(r)) stav.cakajuce--; });
  return stav;
}

async function pockajNaVypocet(page, stav) {
  await page.waitForTimeout(500);
  await expect.poll(() => stav.cakajuce, { message: 'Allianz neprepočítal cenu', timeout: 30_000 }).toBe(0);
}

const pokracovat = page => page.getByRole('button', { name: 'POKRAČOVAŤ' }).click();

// -------------------------------------------------------------
// Vyplnenie kalkulačky (kroky 1–3 až po „Ponuka pre Vás“)
// -------------------------------------------------------------

async function vyplnAllianz(page, scenar) {
  const stav = sledujAllianz(page);
  page.allianzStav = stav; // použije precitajCenyAllianz
  const termin = terminCesty(scenar.dni);

  // Okno „Zavolajte mi“ sa môže samo otvoriť a zakryť formulár → zavrieť
  await page.addLocatorHandler(page.getByText('Nechajte nám kontakt'),
    () => page.locator('.qbe-help-modal_close-button').click(), { noWaitAfter: true });

  const rocne = scenar.typCesty === 2;
  await test.step(rocne ? `Celoročné poistenie od ${termin.odchod}` : `Termín: ${termin.odchod} – ${termin.prichod}`, async () => {
    await page.goto(URL, { waitUntil: 'domcontentloaded' });
    await page.locator('#onetrust-accept-btn-handler').click({ timeout: 10_000 }).catch(() => {});
    if (rocne) {
      const prepinac = page.locator('nx-switcher', { hasText: 'Celoročné poistenie' });
      await prepinac.locator('label').click();
      await expect(prepinac.locator('input[type="checkbox"]')).toBeChecked();
      await page.locator('#beginDate').fill(termin.odchod);
      await page.locator('#beginDate').press('Tab');
    } else {
      await page.locator('#beginDate').fill(termin.odchod);
      await page.locator('#endDate').fill(termin.prichod);
      await page.locator('#endDate').press('Tab');
    }
    await pokracovat(page);
  });

  await test.step(`Zóna: ${zona(scenar)}`, async () => {
    await page.getByRole('button', { name: zona(scenar) }).click();
    await pokracovat(page);
  });

  const osoby = pocty(scenar.veky);
  await test.step(`Kontakt a osoby: ${osoby.map(o => `${o.nazov} ${o.pocet}`).join(', ')}`, async () => {
    await page.locator('#firstName').fill(KONTAKT.meno);
    await page.locator('#lastName').fill(KONTAKT.priezvisko);
    await page.locator('input[type="tel"]').fill(KONTAKT.telefon);

    // Stepper: [Decrement] [#nx-number-stepper-N] [Increment]
    for (const [i, o] of osoby.entries()) {
      for (let n = 0; n < o.pocet; n++) {
        await page.getByRole('button', { name: 'Increment' }).nth(i).click();
      }
      await expect(page.locator(`#nx-number-stepper-${i}`), o.nazov).toHaveValue(String(o.pocet));
    }

    await pokracovat(page);
    await expect(page).toHaveURL(/#\/offer/, { timeout: 30_000 });
    await expect(page.getByText('Celková cena')).toBeVisible({ timeout: 30_000 });
    await pockajNaVypocet(page, stav);
  });

  if (scenar.sport) {
    await test.step('Pripoistenie: Rizikové športy a činnosti', async () => {
      const prepinac = page.locator('nx-switcher', { hasText: 'rizikových športov' });
      await prepinac.click();
      await expect(prepinac.getByRole('switch')).toBeChecked();
      await pockajNaVypocet(page, stav);
    });
  }
}

// -------------------------------------------------------------
// Čítanie ceny balíčkov Max a Extra
// -------------------------------------------------------------

async function precitajCenyAllianz(page) {
  const stav = page.allianzStav;
  const celkovaCena = page.locator('span', { hasText: /^\s*Celková cena\s*$/ })
    .locator('xpath=following-sibling::span[1]');
  const ceny = {};

  for (const balicek of BALICKY) {
    ceny[balicek.toUpperCase()] = await test.step(`Balíček ${balicek}`, async () => {
      await page.getByRole('button', { name: new RegExp(`^\\s*${balicek}\\b`) }).click();
      // Vybraná záložka ukazuje len názov, nevybraná aj cenu („Extra 7,70 €“)
      await expect(page.getByRole('button', { name: new RegExp(`^\\s*${balicek}\\s*$`) })).toBeVisible();
      await pockajNaVypocet(page, stav);
      return cenaVCentoch(await celkovaCena.innerText());
    });
  }

  return ceny; // napr. { MAX: 1069, EXTRA: 770 }
}

// Celá kalkulácia → { MAX, EXTRA } (v centoch)
async function vypocitajAllianz(page, scenar) {
  await test.step('Allianz – vyplnenie kalkulačky', () => vyplnAllianz(page, scenar));
  return test.step('Allianz – čítanie cien balíčkov', () => precitajCenyAllianz(page));
}

module.exports = { vypocitajAllianz, vyplnAllianz, precitajCenyAllianz, nepodporovane, KONTAKT, EUROPA };
