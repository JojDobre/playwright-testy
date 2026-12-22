// =============================================================
// Union – CELOROČNÉ poistenie (UniTravel celoročné)
// https://www.union.sk/celorocne-cestovne-poistenie-online/
// =============================================================
//
// Krátkodobé poistenie Union je v helpers/union.js. Celoročné má vlastnú stránku:
//   krok 1  územie (Európa / Svet), 1 osoba / rodina, začiatok, max. dĺžka 1 cesty
//   krok 2  vek / počty osôb, šport, manuálna práca + KONTAKT (e-mail, telefón)
//   krok 3  balíky Štandard / Komfort / Premium s ročnou cenou → tu test končí
//
// Porovnáva sa bežná cena balíka (fullPrice = pred zľavou) s produktmi
// „UniTravel celoročné - Štandard / Komfort / Premium“ na poistenie.sk.
//
// KONTAKT
// Union cenu bez e-mailu a telefónu neukáže a na zadaný kontakt sa môže ozvať
// operátor. Test si preto kontakt NEVYMÝŠĽA – zoberie ho zo súboru .env
// v koreni projektu (nie je v gite):
//   UNION_EMAIL=meno@firma.sk
//   UNION_TELEFON=9xxxxxxxx        (bez +421 a bez nuly na začiatku)
// Bez neho sa celoročné scenáre Union preskočia. Každý spustený scenár =
// jeden rozpracovaný dopyt v Unione.

const { test, expect } = require('@playwright/test');
const { terminCesty, normalizuj } = require('./kalkulacka');
const { EUROPA } = require('./allianz');

const URL = 'https://www.union.sk/celorocne-cestovne-poistenie-online/';
// Union: najdlhšia jedna cesta 60 alebo 180 dní – porovnáva sa základných 60
const DLZKA_CESTY = 60;

// Balík vo web odpovedi Union → produkt na poistenie.sk
const BALIKY = {
  STANDARD: 'UniTravel celoročné - Štandard',
  COMFORT: 'UniTravel celoročné - Komfort',
  PREMIUM: 'UniTravel celoročné - Premium',
};

// Územie „Európa“ má Union pri celoročnom širšie než mapa (text na webe Union)
const EUROPA_NAVYSE = [
  'Alžírsko', 'Maroko', 'Tunisko', 'Egypt', 'Izrael', 'Jordánsko', 'Gruzínsko', 'Arménsko', 'Azerbajdžan',
];

function uzemie(scenar) {
  const { zona, nazov } = scenar.destinacia;
  if (zona) return zona === 252 ? 'Európa' : 'Svet';
  if (EUROPA.includes(nazov) || EUROPA_NAVYSE.includes(nazov) || /Rusk.*- Európska časť/.test(nazov)) return 'Európa';
  return 'Svet';
}

const dospelych = veky => veky.filter(v => v >= 18).length;
const deti = veky => veky.filter(v => v < 18).length;

// Čo Union celoročne online nevie → scenár sa preskočí s týmto dôvodom
function nepodporovane(scenar) {
  const { veky } = scenar;
  if (scenar.destinacia.nazov === 'Slovensko') return 'Union celoročné: Slovensko má iné balíky (Hory / Doma / Komplet) – neporovnáva sa';
  if (veky.some(v => v >= 70)) return 'Union celoročné: online poistí najviac do 69 rokov';
  if (veky.length === 1) return null;
  if (veky.length === 2) return 'Union celoročné: online poistí 1 osobu alebo rodinu od 3 osôb – dvojicu web nevie';
  if (dospelych(veky) < 1 || dospelych(veky) > 2 || deti(veky) < 1 || deti(veky) > 7) {
    return 'Union celoročné: rodina je 1–2 dospelí a 1–7 detí';
  }
  if (scenar.ucel === 4) return 'Union celoročné: pri rodine sa manuálna práca nedá zvoliť';
  return null;
}

// Chýba kontakt? (samostatne, lebo to nie je vlastnosť scenára, ale nastavenia)
function chybaKontakt() {
  return process.env.UNION_EMAIL && process.env.UNION_TELEFON ? null
    : 'Union pri celoročnom ukáže cenu až po zadaní kontaktu – doplň UNION_EMAIL a UNION_TELEFON do súboru .env (návod: info.md)';
}

async function vyplnUnionRocne(page, scenar) {
  const { odchod } = terminCesty(scenar.dni);
  const rodina = scenar.veky.length > 1;

  await test.step('Otvorenie kalkulačky Union – celoročné', async () => {
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await expect(page.locator('#dp-input-startDate')).toBeVisible({ timeout: 30_000 });
    await page.locator('#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll').click({ timeout: 5_000 }).catch(() => {});
  });

  await test.step(`Územie: ${uzemie(scenar)}, ${rodina ? 'rodina' : '1 osoba'}, od ${odchod}, cesty max. ${DLZKA_CESTY} dní`, async () => {
    await page.getByText(uzemie(scenar), { exact: true }).first().click();
    await page.getByText(rodina ? 'Rodinu' : '1 osobu', { exact: true }).click();
    const datum = page.locator('#dp-input-startDate');
    const [d, m, r] = odchod.split('.');
    await datum.fill(`${d.padStart(2, '0')}.${m.padStart(2, '0')}.${r}`);
    await datum.press('Enter');
    await page.getByText(`${DLZKA_CESTY} dní`, { exact: true }).click();
    await page.locator('button', { hasText: 'Pokračovať' }).first().click();
    await expect(page, 'Union: krok 2 sa neotvoril').not.toHaveURL(/kam-cestujete/, { timeout: 30_000 });
  });

  await test.step(`Osoby: ${scenar.veky.join(', ')} r.`, async () => {
    if (rodina) {
      await vyberPocet(page, 'Počet dospelých', dospelych(scenar.veky));
      await vyberPocet(page, 'Počet detí', deti(scenar.veky));
    } else {
      await page.getByText(scenar.veky[0] >= 18 ? /^\s*Dospelá osoba/ : /^\s*Dieťa/).first().click();
    }
  });

  const aktivita = scenar.ucel === 4 ? /^\s*Manuálna práca/ : scenar.sport ? /^\s*Šport/ : null;
  if (aktivita) {
    await test.step(`Rozšírenie: ${scenar.ucel === 4 ? 'manuálna práca' : 'šport'}`, async () => {
      const karta = page.locator('.cb-card').filter({ hasText: aktivita });
      await karta.click();
      await expect(karta.locator('input[type="checkbox"]')).toBeChecked();
    });
  }

  await test.step('Kontakt zo súboru .env', async () => {
    await page.getByPlaceholder('Napíšte svoj e-mail').fill(process.env.UNION_EMAIL);
    await page.getByPlaceholder('XXX XXX XXX').fill(process.env.UNION_TELEFON);
  });
}

// Vlastný zoznam (v-select) „Počet dospelých“ / „Počet detí“
async function vyberPocet(page, nazov, pocet) {
  const pole = page.locator('.sf').filter({ hasText: nazov });
  await pole.locator('.vs__dropdown-toggle').click();
  await pole.getByRole('option', { name: String(pocet), exact: true }).click();
  await expect(pole.locator('.vs__selected')).toHaveText(String(pocet));
}

async function vypocitajUnionRocne(page, scenar) {
  const chyba = chybaKontakt();
  if (chyba) throw new Error(chyba);
  await test.step('Union celoročné – vyplnenie', () => vyplnUnionRocne(page, scenar));

  return test.step('Union celoročné – ceny balíkov', async () => {
    const odpoved = page.waitForResponse(r => r.url().includes('/ccp-api/contract/rateForPacks'), { timeout: 60_000 });
    odpoved.catch(() => {}); // chybu ohlási await nižšie
    await page.locator('button', { hasText: /Zobraziť cenu|Pokračovať/ }).first().click();
    // Neplatný kontakt → stránka ostane v kroku 2 a cenu nevypýta
    const zlyKontakt = page.getByText(/Zadajte, prosím, platn/).locator('visible=true').first();
    const o = await Promise.race([
      odpoved,
      zlyKontakt.waitFor({ timeout: 60_000 }).then(async () => {
        throw new Error(`Union neprijal kontakt zo súboru .env: ${await zlyKontakt.innerText()}`);
      }, () => odpoved),
    ]);
    expect(o.ok(), `Union: výpočet ceny vrátil HTTP ${o.status()}`).toBe(true);
    const data = await o.json();

    const ceny = {};
    for (const [balik, produkt] of Object.entries(BALIKY)) {
      const cena = data[balik]?.fullPrice ?? data[balik]?.price;
      if (cena != null) ceny[normalizuj(produkt)] = Math.round(cena * 100);
    }
    expect(Object.keys(ceny).length, 'Union: web nevrátil cenu žiadneho balíka').toBeGreaterThan(0);
    test.info().annotations.push({ type: 'poznámka', description:
      `Union celoročné: územie ${uzemie(scenar)}, jedna cesta max. ${DLZKA_CESTY} dní` });
    return ceny;
  });
}

module.exports = { vypocitajUnionRocne, nepodporovane, chybaKontakt, uzemie, BALIKY };
