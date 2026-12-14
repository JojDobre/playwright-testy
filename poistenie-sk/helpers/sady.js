// =============================================================
// Sady testov pre zariadenia – PC prehliadače, mobily, tablety, komplex
// =============================================================
//
// Každé zariadenie má vlastný malý súbor (napr. mobil/mobil-telefon-ios.spec.js),
// ktorý zavolá jednu funkciu odtiaľto. Zariadenie a prehliadač sa nastavia
// pre celý súbor (test.use) – preto môžu byť všetky testy v jednom projekte
// „poistenie“ a v UI (npm run ui) ich vidno všetky naraz.
//
//   testyPC      TOP 20 na PC v danom prehliadači (Chrome, Firefox, Safari, Edge)
//   testyMobil   TOP 20 na telefóne / tablete so simulovanou sieťou a procesorom
//   testyKomplex KomplexTestMobile – malý telefón, otočenie, systémové
//                nastavenia, skutočná klávesnica (Android alebo iOS)
//
// PC a mobily (TOP 20) porovnávajú karty aj s cenníkom poisťovní
// (ceny-poistovni/<ID>.json – helpers/cennik.js → porovnajKarty):
// zobrazené poisťovne aj ceny. Vypnutie: CENNIK=vypnuty. Komplex ceny neporovnáva.

const { test, expect, devices } = require('@playwright/test');
const scenare = require('../data/scenare'); // TOP 20
const k = require('./kalkulacka');
const m = require('./mobil');
const cennik = require('./cennik');

const POROVNAVAJ_S_CENNIKOM = (process.env.CENNIK || '').toLowerCase() !== 'vypnuty';
const porovnajSCennikom = (page, api, scenar, karty, testInfo) => POROVNAVAJ_S_CENNIKOM &&
  test.step('Kontrola: poisťovne a ceny z cenníka', () => cennik.porovnajKarty(page, api, scenar, karty, testInfo));

// Telefón „je“ na Slovensku: jazyk, časové pásmo a poloha (Bratislava)
const LOKALITA = {
  locale: 'sk-SK',
  timezoneId: 'Europe/Bratislava',
  geolocation: { latitude: 48.1486, longitude: 17.1077 },
};

// Nastavenia zariadenia bez defaultBrowserType (prehliadač určuje browserName)
function zariadenie(meno) {
  const { defaultBrowserType, ...nastavenia } = devices[meno];
  return nastavenia;
}

// Zapíše zariadenie do reportu (stĺpec „Test“ v tabuľke)
function oznac(testInfo, text) {
  testInfo.annotations.push({ type: 'zariadenie', description: text });
}

// -------------------------------------------------------------
// PC – TOP 20 v danom prehliadači, okno 1920×1080
// -------------------------------------------------------------
// testyPC('Firefox', { browserName: 'firefox', zariadenie: 'Desktop Firefox' })
// testyPC('Edge', { browserName: 'chromium', zariadenie: 'Desktop Edge', channel: 'msedge' })
function testyPC(nazov, { browserName, zariadenie: meno, channel }) {
  test.use({
    ...zariadenie(meno),
    browserName,
    ...(channel ? { channel } : {}),
    viewport: { width: 1920, height: 1080 },
    locale: 'sk-SK',
    timezoneId: 'Europe/Bratislava',
  });

  test.describe(`PC – ${nazov}`, () => {
    test.describe.configure({ mode: 'parallel', timeout: 240_000 });

    for (const scenar of scenare) {
      test(`${scenar.id} – ${scenar.popis} – PC ${nazov}`, async ({ page }, testInfo) => {
        await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });
        oznac(testInfo, `PC – ${nazov}`);
        testInfo.annotations.push({ type: 'poznámka',
          description: `Prehliadač: ${nazov} (${page.context().browser()?.browserType().name()} ${page.context().browser()?.version() ?? ''})` });
        const api = k.sledujApi(page);

        await test.step('Krok 1 – vstupné údaje', () => k.vyplnKrok1(page, scenar));
        await m.skontrolujPretekanie(page, `Krok 1 (${nazov})`);

        await m.nacitajPonuky(page, api, scenar, testInfo, nazov);
        await m.skontrolujPretekanie(page, `Krok 2 (${nazov})`);

        const karty = await m.skontrolujKarty(page, api, scenar, nazov);
        console.log(`${scenar.id} – PC ${nazov}: ${karty.length} ponúk`);
        await porovnajSCennikom(page, api, scenar, karty, testInfo);
        await m.prilozSnimku(page, testInfo, 'pc.png'); // len pri chybe
      });
    }
  });
}

// -------------------------------------------------------------
// Mobil / tablet – TOP 20
// -------------------------------------------------------------
// testyMobil('mobil – iOS', { browserName: 'webkit', zariadenie: 'iPhone 14', typ: 'telefon' })
//   telefón: mobilná sieť 4G, procesor 4× pomalší; tablet: Wi-Fi, 2× pomalší
//   (zmena: premenné MOBIL_SIET = 4g | 3g | wifi, MOBIL_CPU = číslo)
function testyMobil(nazov, { browserName, zariadenie: meno, typ }) {
  test.use({ ...zariadenie(meno), browserName, ...LOKALITA });

  test.describe(`${nazov} (${meno})`, () => {
    test.describe.configure({ mode: 'parallel', timeout: 300_000 });

    for (const scenar of scenare) {
      test(`${scenar.id} – ${scenar.popis} – ${nazov}`, async ({ page }, testInfo) => {
        await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });
        oznac(testInfo, nazov);
        await m.nastavProstredie(page, testInfo, { zariadenie: meno, typ });
        const api = k.sledujApi(page);

        await test.step('Krok 1 – vstupné údaje', () => k.vyplnKrok1(page, scenar));
        await m.skontrolujPretekanie(page, `Krok 1 (${meno})`);

        await m.nacitajPonuky(page, api, scenar, testInfo, meno);
        await m.skontrolujPretekanie(page, `Krok 2 (${meno})`);

        const karty = await m.skontrolujKarty(page, api, scenar, meno);
        console.log(`${scenar.id} – ${meno}: ${karty.length} ponúk`);
        await porovnajSCennikom(page, api, scenar, karty, testInfo);
        await m.prilozSnimku(page, testInfo, 'mobil.png'); // len pri chybe
      });
    }
  });
}

// -------------------------------------------------------------
// KomplexTestMobile – náročnejšie situácie na telefóne
// -------------------------------------------------------------
// Predvolene 5 scenárov (1 osoba / rodina / šport / mimo Európy / celoročné),
// s premennou KOMPLEX_SCENARE=top20 všetkých 20.
const KOMPLEX_SCENARE = ['TOP-001', 'TOP-002', 'TOP-004', 'TOP-011', 'TOP-014'];

const VARIANTY = [
  {
    nazov: 'malý telefón',
    zariadenie: { android: 'Galaxy S5', ios: 'iPhone SE' },
    prostredie: { siet: '4g', cpu: 6 },
  },
  {
    nazov: 'otočenie na šírku',
    zariadenie: { android: 'Pixel 7 landscape', ios: 'iPhone 14 landscape' },
    otocenie: true,
  },
  {
    nazov: 'systémové nastavenia',
    zariadenie: { android: 'Pixel 7', ios: 'iPhone 14' },
    kontext: { colorScheme: 'dark', reducedMotion: 'reduce' },
    pismo: 1.3,
  },
  {
    nazov: 'skutočná klávesnica',
    zariadenie: { android: 'Pixel 7', ios: 'iPhone 14' },
    klavesnica: true,
  },
];

// Väčšie písmo v systéme telefónu: mobilné prehliadače ho prenášajú do stránky
// ako väčšiu základnú veľkosť textu – napodobníme to rovnako pre všetky stránky
const skriptPisma = nasobok => `
  document.addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style');
    s.textContent = 'html { font-size: ${nasobok * 100}% !important; -webkit-text-size-adjust: ${nasobok * 100}% !important; text-size-adjust: ${nasobok * 100}% !important; }';
    document.head.appendChild(s);
  });`;

// Otočenie telefónu = výmena šírky a výšky obrazovky
async function otoc(page) {
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: height, height: width });
  await page.waitForTimeout(500); // stránka sa prepočíta po zmene orientácie
  return width > height ? 'na výšku' : 'na šírku';
}

// testyKomplex('ios') – Safari (WebKit), testyKomplex('android') – Chrome
function testyKomplex(platforma) {
  test.use({ browserName: platforma === 'ios' ? 'webkit' : 'chromium' });
  const nazovPlatformy = platforma === 'ios' ? 'iOS' : 'Android';
  const vybrane = (process.env.KOMPLEX_SCENARE || '').toLowerCase() === 'top20'
    ? scenare
    : scenare.filter(s => KOMPLEX_SCENARE.includes(s.id));

  test.describe(`KomplexTestMobile – ${nazovPlatformy}`, () => {
    test.describe.configure({ mode: 'parallel', timeout: 420_000 });

    for (const variant of VARIANTY) {
      for (const scenar of vybrane) {
        test(`${scenar.id} – ${scenar.popis} – ${variant.nazov}`, async ({ browser }, testInfo) => {
          await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });
          oznac(testInfo, `komplex ${nazovPlatformy} – ${variant.nazov}`);

          const menoZariadenia = variant.zariadenie[platforma];
          const popis = `${menoZariadenia}, ${variant.nazov}`;

          // Každý variant má iné zariadenie → vlastný kontext prehliadača
          const context = await browser.newContext({
            ...zariadenie(menoZariadenia), ...LOKALITA, ...(variant.kontext ?? {}),
            baseURL: testInfo.project.use.baseURL,
          });
          try {
            if (variant.pismo) await context.addInitScript(skriptPisma(variant.pismo));
            const page = await context.newPage();
            await m.nastavProstredie(page, testInfo, { zariadenie: menoZariadenia, typ: 'telefon', ...(variant.prostredie ?? {}) });
            if (variant.klavesnica) k.zapniKlavesnicu(page);
            const api = k.sledujApi(page);

            if (variant.kontext || variant.pismo) {
              testInfo.annotations.push({ type: 'poznámka', description:
                `Systém telefónu: tmavý režim, obmedzené animácie, písmo ${Math.round(variant.pismo * 100)} %` });
            }
            if (variant.klavesnica) {
              testInfo.annotations.push({ type: 'poznámka', description:
                'Skutočná klávesnica: po ťuknutí do poľa zaberie 40 % obrazovky, text sa píše po znakoch (80 ms)' });
            }

            await test.step('Krok 1 – vstupné údaje', () => k.vyplnKrok1(page, scenar));
            await m.skontrolujPretekanie(page, `Krok 1 (${popis})`);

            await m.nacitajPonuky(page, api, scenar, testInfo, popis);
            await m.skontrolujPretekanie(page, `Krok 2 (${popis})`);
            const karty = await m.skontrolujKarty(page, api, scenar, popis);
            await m.prilozSnimku(page, testInfo, `${variant.nazov}.png`);

            if (variant.kontext?.colorScheme === 'dark') {
              await test.step('Tmavý režim – reaguje stránka?', async () => {
                const tmava = await page.evaluate(() => {
                  const farba = getComputedStyle(document.body).backgroundColor.match(/\d+/g)?.map(Number) ?? [255, 255, 255];
                  return (farba[0] + farba[1] + farba[2]) / 3 < 100;
                });
                // Web nemusí mať tmavý režim – je to informácia, nie chyba
                testInfo.annotations.push({ type: 'poznámka', description:
                  tmava ? 'Stránka sa v tmavom režime telefónu prepla na tmavé pozadie'
                        : 'Stránka nemá tmavý režim (pozadie ostáva svetlé) – rozloženie aj tak skontrolované' });
              });
            }

            if (variant.otocenie) {
              for (let i = 0; i < 2; i++) {
                const poloha = await test.step('Otočenie telefónu', () => otoc(page));
                const kde = `${popis} → ${poloha}`;
                await m.skontrolujPretekanie(page, `Krok 2 (${kde})`);
                const poOtoceni = await m.skontrolujKarty(page, api, scenar, kde);
                expect.soft(poOtoceni.length, `Po otočení (${poloha}) zmizli ponuky`).toBe(karty.length);
                await m.prilozSnimku(page, testInfo, `otocene-${poloha.replace(' ', '-')}.png`);
              }
            }

            console.log(`${scenar.id} – komplex ${nazovPlatformy} – ${popis}: ${karty.length} ponúk`);
          } finally {
            await context.close();
          }
        });
      }
    }
  });
}

module.exports = { testyPC, testyMobil, testyKomplex };
