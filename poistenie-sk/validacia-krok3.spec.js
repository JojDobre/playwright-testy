// =============================================================
// Validácia formulára v kroku 3 („Doplňujúce údaje“) na poistenie.sk
// =============================================================
//
// Každý test: krok 1 (1 osoba, 30 rokov, Európa, dnes – zajtra) → krok 2
// (prvá ponuka) → krok 3 a tam skúša údaje poistníka a poisteného.
// Beží v projekte „poistenie“ (desktop Chrome).
//
// BEZPEČNOSŤ: platné údaje sa len vpíšu a skontrolujú, formulár sa s nimi
// NIKDY neodošle („Dokončiť poistenie“ sa stlačí len keď je v ňom chyba),
// takže nevznikne návrh zmluvy ani platba. Údaje sú vymyslené
// (test@example.com, „Testovací“, vygenerované rodné čísla).
//
// 1. Prázdny formulár → pri každom povinnom poli správna hláška, ostane v kroku 3
// 2. Zlé formáty → hláška (e-mail, meno, priezvisko, telefón, PSČ, číslo domu,
//    rodné číslo – tvar, kontrolná číslica, neexistujúci mesiac)
// 3. Rodné číslo poisteného musí sedieť s vekom z kroku 1 (presne na deň)
// 4. Platné údaje → žiadna hláška (PSČ doplní mesto, RČ s lomkou aj bez nej…)
// 5. „Nastaviť zhodné s poistníkom“ prenesie meno, priezvisko a RČ
// 6. Právnická osoba – IČO a obchodné meno sú povinné, IČO doplní obchodné meno
//
// ZNAME_CHYBY – rovnako ako vo validacia.spec.js („Známa chyba“ v reporte).
//
// Spustenie:  npm run test:validacia        (spustí krok 1 aj krok 3)
//   len krok 3:  npx playwright test --project=poistenie validacia-krok3

const { test, expect } = require('@playwright/test');
const k = require('./helpers/kalkulacka');

test.use({ locale: 'sk-SK', timezoneId: 'Europe/Bratislava' });

const VEK = 30; // vek poisteného v kroku 1

// -------------------------------------------------------------
// Známe chyby webu (názov testu → popis)
// -------------------------------------------------------------
const ZNAME_CHYBY = {
  'poistník mladší ako 18 rokov': 'Rodné číslo poistníka, ktorý má 16 rokov, web prijme bez hlášky. (Over, či poistník musí byť plnoletý – ak nie, test vymaž.)',
  'rodné číslo s dátumom narodenia v budúcnosti': 'Rodné číslo s dátumom narodenia v budúcnosti (o rok) web prijme bez hlášky.',
};

// -------------------------------------------------------------
// Rodné čísla (vymyslené, ale s platnou kontrolnou číslicou)
// -------------------------------------------------------------
// Dátum narodenia osoby, ktorá má dnes presne `roky` rokov (+ posun v dňoch)
function narodenie(roky, posunDni = 0) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setFullYear(d.getFullYear() - roky);
  d.setDate(d.getDate() + posunDni);
  return d;
}

// 10-miestne RČ (narodení od 1954): RRMMDD + 4 číslice, celé deliteľné 11
function rodneCislo(datum, { zena = false, lomka = false, zlaKontrola = false, mesiac } = {}) {
  const dd = n => String(n).padStart(2, '0');
  const zaklad = dd(datum.getFullYear() % 100) + dd(mesiac ?? datum.getMonth() + 1 + (zena ? 50 : 0)) + dd(datum.getDate());
  for (let s = 100; s < 10_000; s++) {
    const rc = zaklad + String(s).padStart(4, '0');
    if ((BigInt(rc) % 11n === 0n) !== zlaKontrola) return lomka ? `${rc.slice(0, 6)}/${rc.slice(6)}` : rc;
  }
}

// -------------------------------------------------------------
// Pomocné funkcie
// -------------------------------------------------------------
function krok3(page) {
  const k3 = page.locator('app-wizard-step3');
  const pole = id => page.locator(`[data-test-id="${id}"]`);
  // Polia bez data-test-id (ulica, číslo domu, IČO, obchodné meno) – podľa popisu
  const podlaPopisu = text => k3.getByLabel(text, { exact: true });
  const najdi = p => (typeof p === 'string' && p.startsWith('Step3.') ? pole(p) : typeof p === 'string' ? podlaPopisu(p) : p);
  // Hláška patrí do toho istého bloku (.mb-3) ako pole
  const hlaska = p => najdi(p).locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " mb-3 ")][1]').locator('.invalid-feedback');

  return {
    k3,
    pole: najdi,
    hlaska,
    vpis: async (p, v) => { await najdi(p).fill(v); await najdi(p).press('Tab'); },
    odosliSChybou: async () => {
      // Odoslať sa smie len formulár, v ktorom je chyba – inak by vznikol návrh zmluvy
      await expect(k3.locator('.invalid-feedback, input.invalid, .ng-invalid input').first(),
        'Formulár sa odosiela len s chybou').toBeAttached();
      await pole('Step3.submit').click();
    },
  };
}

// Krok 1 → krok 2 → prvá ponuka → krok 3
async function dostanSaDoKroku3(page) {
  await k.otvorKalkulacku(page);
  const pole = id => page.locator(`[data-test-id="${id}"]`);
  await test.step(`Krok 1 – 1 osoba, ${VEK} rokov`, async () => {
    await pole('Step1.age.0').fill(String(VEK));
    await pole('Step1.submit').click();
    await expect(page.locator('app-wizard-step2')).toBeVisible({ timeout: 30_000 });
  });
  await test.step('Krok 2 – výber prvej ponuky', async () => {
    const tlacidlo = page.locator('[data-test-id^="Step2.CalculationResult.SubmitProduct."]').first();
    await expect(tlacidlo, 'V kroku 2 sa neukázala žiadna ponuka').toBeEnabled({ timeout: 90_000 });
    // Karty sa ešte prekresľujú (načítavajú sa ďalšie ponuky) – klik môže „prepadnúť“ → skúsiť znova
    await expect(async () => {
      if (page.url().includes('krok2')) await tlacidlo.click({ timeout: 5_000 });
      await expect(page).toHaveURL(/\/cestovne\/krok3/, { timeout: 5_000 });
    }).toPass({ timeout: 60_000 });
  });
  await test.step('Krok 3 – Doplňujúce údaje', async () => {
    await expect(page).toHaveURL(/\/cestovne\/krok3/, { timeout: 30_000 });
    await expect(page.locator('app-wizard-step3')).toBeVisible();
  });
}

async function ostalVKroku3(page) {
  await page.waitForTimeout(1_500);
  await expect(page, 'Formulár s chybou nesmie pustiť do kroku 4').toHaveURL(/\/cestovne\/krok3/);
}

// Spustí test; pri známej chybe ho označí „očakávane padá“
function pripad(nazov, telo) {
  test(nazov, async ({ page }, testInfo) => {
    if (ZNAME_CHYBY[nazov]) {
      test.fail(true, `Známa chyba webu: ${ZNAME_CHYBY[nazov]}`);
      testInfo.annotations.push({ type: 'varovanie', description: `Známa chyba webu: ${ZNAME_CHYBY[nazov]}` });
    }
    test.setTimeout(180_000);
    await dostanSaDoKroku3(page);
    await telo(page, krok3(page), testInfo);
  });
}

// Skontroluje hlášky pre zoznam [pole, hodnota, očakávaná hláška | RegExp]
async function skontrolujHlasky(f, zoznam) {
  for (const [p, hodnota, text] of zoznam) {
    await test.step(`${p} = „${hodnota}“ → ${text instanceof RegExp ? 'hláška' : `„${text}“`}`, async () => {
      await f.vpis(p, hodnota);
      await expect.soft(f.hlaska(p), `${p} = „${hodnota}“`).toHaveText(text);
    });
  }
}

// -------------------------------------------------------------
// Testy
// -------------------------------------------------------------
test.describe('Validácia kroku 3 – Doplňujúce údaje', () => {
  test.describe.configure({ mode: 'parallel' });

  pripad('prázdny formulár – hlášky pri povinných poliach', async (page, f) => {
    await f.odosliSChybou();
    const POVINNE = [
      ['Step3.holder.email', 'Zadajte e-mail.'],
      ['Step3.holder.firstName', 'Zadajte krstné meno.'],
      ['Step3.holder.lastName', 'Zadajte priezvisko.'],
      ['Step3.holder.personalNumber', 'Zadajte rodné číslo.'],
      ['Step3.holder.phone', 'Zadajte telefón.'],
      ['Step3.holder.zip', 'Zadajte PSČ.'],
      ['Ulica', 'Zadajte ulicu.'],
      ['Číslo domu', 'Zadajte číslo domu.'],
      ['Step3.client.0.firstName', 'Zadajte krstné meno.'],
      ['Step3.client.0.lastName', 'Zadajte priezvisko.'],
      ['Step3.client.0.personalNumber', 'Zadajte rodné číslo.'],
    ];
    for (const [p, text] of POVINNE) await expect.soft(f.hlaska(p), `Hláška pri poli ${p}`).toHaveText(text);
    await ostalVKroku3(page);
  });

  pripad('zlé formáty – e-mail, meno, telefón, PSČ, číslo domu', async (page, f) => {
    await f.odosliSChybou(); // prázdny formulár – hlášky sa začnú ukazovať
    await skontrolujHlasky(f, [
      ['Step3.holder.email', 'a b@c.sk', 'Zadajte e-mail v správnom formáte.'],
      ['Step3.holder.email', 'bez-zavinaca.sk', 'Zadajte e-mail v správnom formáte.'],
      ['Step3.holder.firstName', 'J4n', /\S/],
      ['Step3.holder.lastName', "O'Neil", 'Text obsahuje nepovolené znaky.'],
      ['Step3.holder.lastName', '123', /\S/],
      ['Step3.holder.phone', 'abc', /\S/],
      ['Step3.holder.phone', '+421 12', /\S/],
      ['Step3.holder.phone', '+42190012345678', /\S/],
      ['Step3.holder.zip', '999', 'Zadajte PSČ.'],
      ['Step3.holder.zip', 'ABCDE', 'Zadajte PSČ.'],
      ['Číslo domu', 'abc', 'Zadajte číslo domu v tvare "súpisné/orientačné" alebo "orientačné" číslo.'],
    ]);
    await f.odosliSChybou();
    await ostalVKroku3(page);
  });

  pripad('rodné číslo – tvar, kontrolná číslica, neexistujúci dátum', async (page, f) => {
    await f.odosliSChybou();
    const nar = narodenie(VEK);
    await skontrolujHlasky(f, [
      ['Step3.holder.personalNumber', '123', 'Zadajte rodné číslo v správnom tvare.'],
      ['Step3.holder.personalNumber', 'abcdefghij', /\S/],
      ['Step3.holder.personalNumber', rodneCislo(nar, { zlaKontrola: true }), /Zadajte rodné číslo v správnom tvare/],
      ['Step3.holder.personalNumber', rodneCislo(nar, { mesiac: 13 }), /\S/], // 13. mesiac neexistuje
      ['Step3.client.0.personalNumber', rodneCislo(nar, { zlaKontrola: true }), /Zadajte rodné číslo v správnom tvare/],
    ]);
    await f.odosliSChybou();
    await ostalVKroku3(page);
  });

  pripad(`rodné číslo poisteného musí sedieť s vekom ${VEK} rokov`, async (page, f) => {
    const NESEDI = 'Rodné číslo nezodpovedá veku zadanej osoby z kroku 1 alebo z neho nie je možné určiť správny dátum narodenia.';
    const rc = 'Step3.client.0.personalNumber';
    await skontrolujHlasky(f, [
      [rc, rodneCislo(narodenie(VEK, 1)), NESEDI],          // 30. narodeniny až zajtra → má 29
      [rc, rodneCislo(narodenie(VEK + 1)), NESEDI],         // dnes má 31
      [rc, rodneCislo(narodenie(VEK - 5)), NESEDI],
    ]);
    for (const [popis, hodnota] of [
      ['dnes má 30. narodeniny', rodneCislo(narodenie(VEK))],
      ['30 rokov a 200 dní', rodneCislo(narodenie(VEK, -200))],
      ['žena (mesiac + 50)', rodneCislo(narodenie(VEK, -10), { zena: true })],
      ['s lomkou', rodneCislo(narodenie(VEK, -10), { lomka: true })],
    ]) {
      await test.step(`${popis}: ${hodnota} → bez hlášky`, async () => {
        await f.vpis(rc, hodnota);
        await expect.soft(f.hlaska(rc), `RČ ${hodnota} (${popis}) má byť platné`).toHaveCount(0);
      });
    }
  });

  // Len vpíše a skontroluje – NEODOSIELA
  pripad('platné údaje bez hlášky (bez odoslania)', async (page, f) => {
    const PLATNE = [
      ['Step3.holder.email', 'test@example.com'],
      ['Step3.holder.firstName', 'Anna-Mária'],
      ['Step3.holder.lastName', 'Testovacia'],
      ['Step3.holder.personalNumber', rodneCislo(narodenie(VEK, -10), { zena: true, lomka: true })],
      ['Step3.holder.phone', '+421 900 123 456'],
      ['Ulica', 'Hlavná'],
      ['Číslo domu', '12/A'],
      ['Step3.client.0.firstName', 'Ján'],
      ['Step3.client.0.lastName', 'Testovací'],
      ['Step3.client.0.personalNumber', rodneCislo(narodenie(VEK, -10))],
    ];
    for (const [p, v] of PLATNE) {
      await f.vpis(p, v);
      await expect.soft(f.hlaska(p), `${p} = „${v}“ má byť platné`).toHaveCount(0);
    }
    await test.step('PSČ „811 01“ → 81101 a mesto Bratislava', async () => {
      await f.vpis('Step3.holder.zip', '811 01');
      await expect(f.pole('Step3.holder.zip')).toHaveValue('81101');
      await expect(f.hlaska('Step3.holder.zip')).toHaveCount(0);
      await expect(f.pole('Step3.holder.city').locator('option', { hasText: 'Bratislava' })).toBeAttached({ timeout: 10_000 });
    });
    await test.step('Telefón aj bez medzier', async () => {
      await f.vpis('Step3.holder.phone', '+421900123456');
      await expect.soft(f.hlaska('Step3.holder.phone')).toHaveCount(0);
    });
    await test.step('Krajina – Slovensko a Česká republika', async () => {
      await expect.soft(f.pole('Step3.holder.countryId').locator('option')).toHaveText([/Slovensko/, /Česká republika/]);
    });
  });

  pripad('„Nastaviť zhodné s poistníkom“ prenesie údaje', async (page, f) => {
    const rc = rodneCislo(narodenie(VEK, -10));
    await f.vpis('Step3.holder.firstName', 'Ján');
    await f.vpis('Step3.holder.lastName', 'Testovací');
    await f.vpis('Step3.holder.personalNumber', rc);
    await f.k3.getByText('Nastaviť zhodné s poistníkom').click();
    await expect(f.pole('Step3.client.0.firstName')).toHaveValue('Ján');
    await expect(f.pole('Step3.client.0.lastName')).toHaveValue('Testovací');
    await expect(f.pole('Step3.client.0.personalNumber')).toHaveValue(rc);
    await expect(f.pole('Step3.client.0.firstName'), 'Polia poisteného sa zamknú').toBeDisabled();
    await test.step('Zmena poistníka sa prenesie aj k poistenému', async () => {
      await f.vpis('Step3.holder.firstName', 'Jana');
      await expect(f.pole('Step3.client.0.firstName')).toHaveValue('Jana');
    });
  });

  pripad('právnická osoba – IČO a obchodné meno', async (page, f) => {
    await f.pole('Step3.holder.clientTypeId').selectOption({ label: 'Právnická osoba' });
    await expect(f.pole('IČO')).toBeVisible();
    await f.odosliSChybou();
    await expect.soft(f.hlaska('IČO')).toHaveText('Zadajte IČO.');
    await expect.soft(f.hlaska('Obchodné meno')).toHaveText('Zadajte obchodné meno.');
    await skontrolujHlasky(f, [
      ['IČO', '123', 'Zadajte IČO.'],
      ['IČO', 'abcdefgh', 'Zadajte IČO.'],
    ]);
    await test.step('Platné IČO doplní obchodné meno z registra', async () => {
      await f.vpis('IČO', '35763469'); // Slovak Telekom, a.s. – verejný údaj z registra
      await expect(f.hlaska('IČO')).toHaveCount(0);
      await expect(f.pole('Obchodné meno')).toHaveValue(/Slovak Telekom/, { timeout: 15_000 });
    });
    await ostalVKroku3(page);
  });

  // Známe chyby / pravidlá na overenie
  pripad('poistník mladší ako 18 rokov', async (page, f) => {
    await f.odosliSChybou();
    await f.vpis('Step3.holder.personalNumber', rodneCislo(narodenie(16, -10)));
    await expect(f.hlaska('Step3.holder.personalNumber'), 'Poistník musí byť plnoletý').toHaveText(/\S/);
  });

  pripad('rodné číslo s dátumom narodenia v budúcnosti', async (page, f) => {
    await f.odosliSChybou();
    const buduce = new Date();
    buduce.setFullYear(buduce.getFullYear() + 1);
    await f.vpis('Step3.holder.personalNumber', rodneCislo(buduce));
    await expect(f.hlaska('Step3.holder.personalNumber'), 'Dátum narodenia nesmie byť v budúcnosti').toHaveText(/\S/);
  });
});
