// =============================================================
// Simulované prostredie mobilu a spoločné kontroly
// (testy v priečinkoch mobil/, komplex/ a pc/)
// =============================================================
//
// Každý súbor testov si zariadenie nastaví sám (helpers/sady.js):
//   • prehliadač    Android = Chromium (Chrome), iOS = WebKit (engine Safari)
//   • zariadenie    rozmer obrazovky, hustota pixelov, user-agent, dotyk (hasTouch),
//                   mobilné zobrazenie (isMobile), orientácia na výšku
//   • lokalita      jazyk sk-SK, časové pásmo Europe/Bratislava, poloha Bratislava
//
// Tu sa navyše zapne:
//   • sieť          (premenná MOBIL_SIET: 4g | 3g | wifi; telefón 4g, tablet wifi)
//   • pomalší procesor (MOBIL_CPU, koľkokrát pomalší; telefón 4×, tablet 2×)
//   • ťukanie prstom namiesto kliknutí myšou (helpers/kalkulacka.js)
//
// Rozdiel Android / iOS: Chromium vie sieť (oneskorenie + rýchlosť) aj procesor
// spomaliť priamo. WebKit to nevie – na iOS sa sieť simuluje oneskorením
// každej požiadavky a procesor sa nespomaľuje.

const { test, expect } = require('@playwright/test');
const k = require('./kalkulacka');
const { zapniDotyk } = k;

// Rovnaké hodnoty ako predvoľby v Chrome DevTools
const SIETE = {
  '4g':   { nazov: 'mobilná sieť 4G', oneskorenie: 150, stahovanie: 1.6, odosielanie: 0.75 },  // „Slow 4G“
  '3g':   { nazov: 'mobilná sieť 3G', oneskorenie: 400, stahovanie: 0.4, odosielanie: 0.4 },   // „3G“
  'wifi': null,
};

// Predvolené prostredie podľa zariadenia (prepíše sa premennými MOBIL_SIET / MOBIL_CPU):
//   telefón – mobilná sieť 4G, procesor 4× pomalší
//   tablet  – Wi-Fi, procesor 2× pomalší
function nastavenie(predvolene = {}) {
  const tablet = predvolene.typ === 'tablet';
  const siet = (process.env.MOBIL_SIET || predvolene.siet || (tablet ? 'wifi' : '4g')).toLowerCase();
  if (!(siet in SIETE)) throw new Error(`MOBIL_SIET=${siet} nepoznám – použi 4g, 3g alebo wifi`);
  const cpu = Number(process.env.MOBIL_CPU || predvolene.cpu || (tablet ? 2 : 4));
  return { siet: SIETE[siet], cpu: cpu > 1 ? cpu : 1 };
}

// Mbit/s → bajty za sekundu (formát Chrome DevTools)
const bajty = mbit => Math.round((mbit * 1024 * 1024) / 8);

// moznosti: { zariadenie: 'iPhone SE', typ: 'telefon' | 'tablet', siet: '3g', cpu: 6 }
async function nastavProstredie(page, testInfo, moznosti = {}) {
  const { siet, cpu } = nastavenie(moznosti);
  const prehliadac = page.context().browser()?.browserType().name();
  const popis = [];

  zapniDotyk(page);
  popis.push('ťukanie prstom');

  if (prehliadac === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    if (siet) {
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: siet.oneskorenie,
        downloadThroughput: bajty(siet.stahovanie),
        uploadThroughput: bajty(siet.odosielanie),
      });
      popis.push(`${siet.nazov} (${siet.oneskorenie} ms, ↓ ${siet.stahovanie} Mbit/s, ↑ ${siet.odosielanie} Mbit/s)`);
    } else {
      popis.push('Wi-Fi (bez spomalenia)');
    }
    if (cpu > 1) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
      popis.push(`procesor ${cpu}× pomalší`);
    }
  } else {
    // WebKit (iOS): každú požiadavku pozdržíme o oneskorenie siete
    if (siet) {
      await page.route('**/*', async route => {
        await new Promise(r => setTimeout(r, siet.oneskorenie));
        await route.continue().catch(() => {});
      });
      popis.push(`${siet.nazov} (oneskorenie ${siet.oneskorenie} ms na požiadavku; rýchlosť WebKit nevie obmedziť)`);
    } else {
      popis.push('Wi-Fi (bez spomalenia)');
    }
    if (cpu > 1) popis.push('procesor sa na iOS nespomaľuje (WebKit to nevie)');
  }

  const { width, height } = page.viewportSize();
  testInfo.annotations.push({ type: 'poznámka', description:
    `${moznosti.zariadenie ?? 'zariadenie'} (${prehliadac}): obrazovka ${width} × ${height} px; ${popis.join('; ')}` });
}

// -------------------------------------------------------------
// Kontroly stránky na mobile / tablete
// -------------------------------------------------------------

// Načítanie ponúk dlhšie ako toto (sekundy) je varovanie v reporte
const POMALE_NACITANIE_S = 30;
// Koľko pixelov smie stránka „pretekať“ do strany (zaokrúhľovanie)
const TOLERANCIA_PX = 1;

// Čo vytŕča z obrazovky doprava (null = nič)
async function pretekanie(page) {
  return page.evaluate(tol => {
    const sirka = document.documentElement.clientWidth;
    const posun = document.documentElement.scrollWidth - sirka;
    if (posun <= tol) return null;
    const vytrca = e => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.right > sirka + tol && getComputedStyle(e).position !== 'fixed';
    };
    // Web je postavený z web-komponentov (napr. <travel-element>) – prechádzame aj ich shadow DOM
    const deti = e => [...(e.shadowRoot ? e.shadowRoot.children : []), ...e.children];
    const vsetky = [];
    const prejdi = e => { for (const d of deti(e)) { vsetky.push(d); prejdi(d); } };
    prejdi(document.body);
    // Vinník = vytŕčajúci prvok, ktorého žiadna vnútorná časť už nevytŕča
    const prvky = vsetky
      .filter(e => vytrca(e) && !deti(e).some(vytrca))
      .slice(0, 5)
      .map(e => {
        const meno = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '')
          + (e.dataset && e.dataset.testId ? `[data-test-id="${e.dataset.testId}"]` : '')
          + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.') : '');
        const text = (e.innerText || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
        return `${meno}${text ? ` „${text}“` : ''} (pravý okraj ${Math.round(e.getBoundingClientRect().right)} px)`;
      });
    // Pseudo-elementy (::before/::after, napr. skryté tooltipy) – v DOM nie sú, rátame ich polohu
    const pseudo = new Map();
    for (const e of vsetky) {
      const r = e.getBoundingClientRect();
      for (const ps of ['::before', '::after']) {
        const c = getComputedStyle(e, ps);
        if (c.content === 'none' || c.content === 'normal' || !/absolute|fixed/.test(c.position)) continue;
        const lavy = c.position === 'fixed' ? 0 : r.left;
        const pravy = /px$/.test(c.left) ? lavy + parseFloat(c.left) + parseFloat(c.width)
          : /px$/.test(c.right) ? r.right - parseFloat(c.right) : NaN;
        if (!(pravy > sirka + tol)) continue;
        const meno = e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/)[0] : '') + ps;
        const p = pseudo.get(meno) || { pocet: 0, pravy: 0, text: c.content.replace(/^"|"$/g, '').slice(0, 40), skryty: c.opacity === '0' || c.visibility === 'hidden' };
        p.pocet++; p.pravy = Math.max(p.pravy, pravy);
        pseudo.set(meno, p);
      }
    }
    for (const [meno, p] of [...pseudo].slice(0, 3)) {
      prvky.push(`${meno} ${p.skryty ? '(neviditeľný, napr. tooltip) ' : ''}„${p.text}“ – ${p.pocet}× (pravý okraj až ${Math.round(p.pravy)} px)`);
    }
    return `stránka je o ${posun} px širšia ako obrazovka (${sirka} px). Vytŕča: ${prvky.join(', ') || '?'}`;
  }, TOLERANCIA_PX);
}

// Známe chyby webu, ktoré rozširujú stránku – nehlásia sa ako nová chyba,
// len ako varovanie v reporte. Keď ich vývojári opravia, riadok vymaž.
const ZNAME_PRETEKANIE = {
  '.calculation-result-benefit::before':
    'skryté tooltipy pri výhodách balíčka (button.calculation-result-benefit::before) rozširujú stránku',
};

// Skryje známe chyby (CSS aj v shadow DOM) a zistí, či stránka ešte preteká
async function pretekanieBezZnamych(page) {
  const css = Object.keys(ZNAME_PRETEKANIE).map(sel => `${sel} { display: none !important; }`).join('\n');
  await page.evaluate(css => {
    const korene = [document];
    const prejdi = e => { for (const d of e.querySelectorAll('*')) if (d.shadowRoot) { korene.push(d.shadowRoot); prejdi(d.shadowRoot); } };
    prejdi(document);
    for (const k of korene) {
      const st = document.createElement('style');
      st.className = 'pw-zname-pretekanie';
      st.textContent = css;
      (k.head || k).appendChild(st);
    }
  }, css);
  try {
    return await pretekanie(page);
  } finally {
    await page.evaluate(() => {
      const korene = [document];
      const prejdi = e => { for (const d of e.querySelectorAll('*')) if (d.shadowRoot) { korene.push(d.shadowRoot); prejdi(d.shadowRoot); } };
      prejdi(document);
      for (const k of korene) k.querySelectorAll('style.pw-zname-pretekanie').forEach(st => st.remove());
    });
  }
}

async function skontrolujPretekanie(page, popis) {
  await test.step(`${popis} – nič nevytŕča z obrazovky`, async () => {
    const problem = await pretekanie(page);
    if (problem && (await pretekanieBezZnamych(page)) === null) {
      // Preteká len kvôli známej chybe → varovanie, nie červený test
      test.info().annotations.push({ type: 'varovanie',
        description: `Známa chyba webu (${popis}): ${problem}` });
      return;
    }
    expect.soft(problem, popis).toBeNull();
  });
}

// Načíta ponuky (+ športy) a zmeria čas
async function nacitajPonuky(page, api, scenar, testInfo, popis) {
  await test.step('Krok 2 – načítanie ponúk', async () => {
    const start = Date.now();
    await k.nacitajCeny(page, api, scenar);
    const sekundy = (Date.now() - start) / 1000;
    testInfo.annotations.push({ type: sekundy > POMALE_NACITANIE_S ? 'varovanie' : 'poznámka',
      description: `Načítanie všetkých ponúk (${popis}): ${sekundy.toFixed(1)} s` });
    if (scenar.sport) await k.zapniSporty(page, api, scenar);
  });
  if (api.chyby.size || api.konzola.length) {
    testInfo.annotations.push({ type: 'varovanie', description: k.popisChyb(api) });
  }
}

// Každá karta: viditeľná, celá na šírku obrazovky, s cenou a tlačidlom „Poistiť online“
async function skontrolujKarty(page, api, scenar, popis) {
  return test.step(`Krok 2 – karty poisťovní (${popis})`, async () => {
    const { width } = page.viewportSize();
    const zoznam = await k.precitajKarty(page);
    expect.soft(zoznam.length, `Na zariadení (${popis}) sa nezobrazila žiadna ponuka.\n${k.popisChyb(api)}`).toBeGreaterThan(0);

    for (const karta of zoznam) {
      const a = api.ceny.get(`${karta.produktId}|${karta.opakovaneCesty ? 2 : scenar.typCesty}`);
      const nazov = a ? `${a.poistovna} – ${a.produkt}${karta.opakovaneCesty ? ' (opakované cesty)' : ''}` : `produkt ${karta.produktId}`;
      const el = page.locator(`article[data-test-id="Step2.CalculationResult.${karta.produktId}${karta.opakovaneCesty ? '.repeatedTrips' : ''}"]`);

      // Každý krok má vlastný časový limit – neviditeľná karta je chyba, nie zaseknutý test
      const viditelna = await el.scrollIntoViewIfNeeded({ timeout: 10_000 }).then(() => true, () => false);
      expect.soft(viditelna, `${nazov}: karta je viditeľná (${popis})`).toBe(true);
      if (!viditelna) continue;

      const box = await el.boundingBox();
      expect.soft(box && box.x >= -TOLERANCIA_PX && box.x + box.width <= width + TOLERANCIA_PX,
        `${nazov}: karta sa zmestí na šírku obrazovky (x ${Math.round(box?.x)}, šírka ${Math.round(box?.width)} px, obrazovka ${width} px, ${popis})`)
        .toBe(true);

      await expect.soft(el.locator(`[data-test-id="Step2.CalculationResult.Price.${karta.produktId}"]`),
        `${nazov}: cena je viditeľná (${popis})`).toBeVisible({ timeout: 5_000 });

      const kupit = el.getByRole('button', { name: /Poistiť online/i }).first();
      await kupit.scrollIntoViewIfNeeded({ timeout: 5_000 }).catch(() => {});
      await expect.soft(kupit, `${nazov}: tlačidlo „Poistiť online“ je viditeľné (${popis})`).toBeVisible({ timeout: 5_000 });
      const b = await kupit.boundingBox({ timeout: 5_000 }).catch(() => null);
      expect.soft(b && b.x + b.width <= width + TOLERANCIA_PX,
        `${nazov}: tlačidlo „Poistiť online“ je celé na obrazovke (${popis})`).toBe(true);

      expect.soft(karta.cena, `${nazov}: na karte je cena`).not.toBeNull();
    }
    return zoznam;
  });
}

// Snímka celej stránky; ak je príliš dlhá na jeden obrázok (> 32 767 px), len viditeľná časť zhora
// Len keď test už má chybu (snímky pri každom teste robili report obrovským).
// Všetky snímky: premenná SNIMKY=vzdy. Pri tvrdom páde urobí snímku aj Playwright
// sám (screenshot: 'only-on-failure' v playwright.config.js).
async function prilozSnimku(page, testInfo, meno) {
  if (!testInfo.errors.length && (process.env.SNIMKY || '').toLowerCase() !== 'vzdy') return;
  await page.evaluate(() => window.scrollTo(0, 0));
  // JPEG – celá stránka na mobile má v PNG vyše 1 MB, v JPEG zlomok
  const nastavenie = { type: 'jpeg', quality: 70 };
  const snimka = await page.screenshot({ ...nastavenie, fullPage: true }).catch(() => page.screenshot(nastavenie));
  await testInfo.attach(meno.replace(/\.png$/, '.jpg'), { contentType: 'image/jpeg', body: snimka });
}

module.exports = {
  nastavProstredie, pretekanie, skontrolujPretekanie, nacitajPonuky, skontrolujKarty, prilozSnimku,
};
