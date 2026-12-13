// =============================================================
// KomplexTestMobile – poistenie.sk v náročnejších mobilných situáciách
// =============================================================
//
// Beží v projektoch „komplex-android“ (Chrome) a „komplex-ios“ (Safari/WebKit).
// Každý scenár sa prejde v štyroch situáciách (VARIANTY nižšie):
//
//   1. malý telefón          Galaxy S5 / iPhone SE (1. gen., 320 px), starší
//                            a pomalší: procesor 6× pomalší (sieť 4G; 3G cez MOBIL_SIET)
//   2. otočenie na šírku     začne na šírku, po načítaní ponúk sa otočí na výšku
//                            a späť – rozloženie musí sedieť v každej polohe
//   3. systémové nastavenia  tmavý režim, obmedzené animácie, väčšie písmo (130 %)
//   4. skutočná klávesnica   ťuknutie do poľa vysunie klávesnicu (zmenší sa viditeľná
//                            plocha), pole musí byť nad ňou, píše sa po znakoch
//
// Ostatné prostredie ako v mobil.spec.js (helpers/mobil.js): ťukanie prstom,
// sieť 4G, pomalší procesor, sk-SK, Europe/Bratislava.
// Kontroluje sa: vyplnenie, načítanie ponúk, nič nevytŕča z obrazovky, karty
// s cenou a tlačidlom „Poistiť online“, snímky do reportu. Ceny sa neporovnávajú.
//
// Scenáre: predvolene 5 typických z TOP 20 (SCENARE nižšie); všetky TOP 20:
//   $env:KOMPLEX_SCENARE="top20"; npm run test:komplex
//
// Spustenie:  npm run test:komplex        (UI: npm run test:komplex:ui)
//   len Android:   npx playwright test --project=komplex-android
//   len iOS:       npx playwright test --project=komplex-ios
//   jedna situácia: npx playwright test --project=komplex-android -g "malý telefón"

const { test, expect, devices } = require('@playwright/test');
const k = require('./helpers/kalkulacka');
const m = require('./helpers/mobil');

// 1 osoba / rodina s dieťaťom / šport / mimo Európy / celoročné
const SCENARE = ['TOP-001', 'TOP-002', 'TOP-004', 'TOP-011', 'TOP-014'];
const vsetky = require('./data/scenare');
const scenare = (process.env.KOMPLEX_SCENARE || '').toLowerCase() === 'top20'
  ? vsetky
  : vsetky.filter(s => SCENARE.includes(s.id));

const LOKALITA = {
  locale: 'sk-SK',
  timezoneId: 'Europe/Bratislava',
  geolocation: { latitude: 48.1486, longitude: 17.1077 },
};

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

test.describe('KomplexTestMobile', () => {
  test.describe.configure({ mode: 'parallel', timeout: 420_000 });

  for (const variant of VARIANTY) {
    for (const scenar of scenare) {
      test(`${scenar.id} – ${scenar.popis} – ${variant.nazov}`, async ({ browser }, testInfo) => {
        await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });

        const platforma = browser.browserType().name() === 'webkit' ? 'ios' : 'android';
        const menoZariadenia = variant.zariadenie[platforma];
        const { defaultBrowserType, ...zariadenie } = devices[menoZariadenia];
        const popis = `${menoZariadenia}, ${variant.nazov}`;

        const context = await browser.newContext({
          ...zariadenie, ...LOKALITA, ...(variant.kontext ?? {}),
          baseURL: testInfo.project.use.baseURL,
        });
        try {
          if (variant.pismo) await context.addInitScript(skriptPisma(variant.pismo));
          const page = await context.newPage();
          await m.nastavProstredie(page, testInfo, { zariadenie: menoZariadenia, ...(variant.prostredie ?? {}) });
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

          console.log(`${scenar.id} – ${testInfo.project.name} – ${popis}: ${karty.length} ponúk`);
        } finally {
          await context.close();
        }
      });
    }
  }
});
