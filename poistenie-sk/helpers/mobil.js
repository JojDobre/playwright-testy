// =============================================================
// Simulované prostredie mobilu (pre mobil.spec.js)
// =============================================================
//
// Projekty „mobil-android“, „mobil-ios“, „tablet-android“ a „tablet-ios“
// v playwright.config.js už nastavujú:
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

const { zapniDotyk } = require('./kalkulacka');

// Rovnaké hodnoty ako predvoľby v Chrome DevTools
const SIETE = {
  '4g':   { nazov: 'mobilná sieť 4G', oneskorenie: 150, stahovanie: 1.6, odosielanie: 0.75 },  // „Slow 4G“
  '3g':   { nazov: 'mobilná sieť 3G', oneskorenie: 400, stahovanie: 0.4, odosielanie: 0.4 },   // „3G“
  'wifi': null,
};

// Predvolené prostredie podľa zariadenia (prepíše sa premennými MOBIL_SIET / MOBIL_CPU):
//   telefón – mobilná sieť 4G, procesor 4× pomalší
//   tablet  – Wi-Fi, procesor 2× pomalší
function nastavenie(projekt) {
  const tablet = projekt.startsWith('tablet-');
  const siet = (process.env.MOBIL_SIET || (tablet ? 'wifi' : '4g')).toLowerCase();
  if (!(siet in SIETE)) throw new Error(`MOBIL_SIET=${siet} nepoznám – použi 4g, 3g alebo wifi`);
  const cpu = Number(process.env.MOBIL_CPU || (tablet ? 2 : 4));
  return { siet: SIETE[siet], cpu: cpu > 1 ? cpu : 1 };
}

// Mbit/s → bajty za sekundu (formát Chrome DevTools)
const bajty = mbit => Math.round((mbit * 1024 * 1024) / 8);

async function nastavProstredie(page, testInfo) {
  const { siet, cpu } = nastavenie(testInfo.project.name);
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
    `${testInfo.project.name} (${prehliadac}): obrazovka ${width} × ${height} px; ${popis.join('; ')}` });
}

module.exports = { nastavProstredie };
