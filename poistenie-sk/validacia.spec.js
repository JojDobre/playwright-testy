// =============================================================
// Validácia formulára na poistenie.sk – krok 1 aj krok 3
// =============================================================
//
// Overuje, či kalkulácia odmietne nesprávne údaje a pustí ďalej správne.
// Beží v projekte „poistenie“ (desktop Chrome).
//
// KROK 1 – „Údaje o ceste“ (ceny sa nenačítavajú, stačí zistiť, či formulár
// ostal v kroku 1 alebo prešiel do kroku 2):
//   1. Zlé údaje → ostane v kroku 1, pri SPRÁVNOM poli je SPRÁVNA hláška
//      (prázdny vek, vek pod 18 / nad 99, text namiesto veku, dátum
//      v minulosti, zlý formát dátumu, príchod pred odchodom, nevybraná krajina…)
//   2. Hraničné, ale platné údaje → prejde do kroku 2
//      (vek 18 a 99, dieťa s vekom 0, 8 osôb, odchod dnes, jednodňová cesta…)
//   3. Správanie – oprava chyby hlášku skryje, do veku sa nedajú
//      napísať písmená, počet osôb mení počet políčok pre vek
//   4. Kontakt (nepovinný) a dlhé/vzdialené cesty – čo má web urobiť
//
// KROK 3 – „Doplňujúce údaje“ (krok 1: 1 osoba, 30 rokov → krok 2: prvá ponuka → krok 3):
//   BEZPEČNOSŤ: platné údaje sa len vpíšu a skontrolujú, formulár sa s nimi
//   NIKDY neodošle („Dokončiť poistenie“ sa stlačí len keď je v ňom chyba) –
//   nevznikne návrh zmluvy ani platba. Údaje sú vymyslené
//   (test@example.com, „Testovací“, vygenerované rodné čísla).
//   5. Prázdny formulár → hláška pri každom povinnom poli
//   6. Zlé formáty – e-mail, meno, priezvisko, telefón, PSČ, číslo domu,
//      rodné číslo (tvar, kontrolná číslica, neexistujúci mesiac)
//   7. Rodné číslo poisteného musí sedieť s vekom z kroku 1 (presne na deň)
//   8. Platné údaje bez hlášky, „Nastaviť zhodné s poistníkom“, právnická osoba (IČO)
//
// ZNAME_CHYBY: chyby webu, o ktorých už vieme. Test je označený ako
// „očakávane padá“ (test.fail) – v reporte oranžová „Známa chyba“.
// Keď ju vývojári opravia, test zčervenie („Opravené?“) – vtedy
// riadok zo ZNAME_CHYBY vymaž.
//
// Spustenie:  npm run test:validacia        (UI: npm run test:validacia:ui)
//   len krok 1:  npx playwright test validacia -g "Validácia –"
//   len krok 3:  npx playwright test validacia -g "Validácia kroku 3"

const { test, expect } = require('@playwright/test');
const k = require('./helpers/kalkulacka');

test.use({ locale: 'sk-SK', timezoneId: 'Europe/Bratislava' });

// -------------------------------------------------------------
// Známe chyby webu (názov testu → popis)
// -------------------------------------------------------------
const ZNAME_CHYBY = {
  'neplatný e-mail': 'Hláška „Zadajte e-mail v správnom formáte.“ sa ukáže, ale formulár aj tak pustí do kroku 2.',
  'neplatný telefón': 'Hláška „Zadajte telefón v správnom formáte.“ sa ukáže, ale formulár aj tak pustí do kroku 2.',
  'odchod o 2 roky': 'Krok 1 dátum prijme, v kroku 2 je 0 ponúk a len všeobecné „Niektoré ponuky sa nepodarilo načítať“.',
  'jednorazová cesta 400 dní': 'Krok 1 dĺžku cesty neobmedzuje, v kroku 2 je len všeobecné „Niektoré ponuky sa nepodarilo načítať“.',
  // krok 3
  'poistník mladší ako 18 rokov': 'Rodné číslo poistníka, ktorý má 16 rokov, web prijme bez hlášky. (Over, či poistník musí byť plnoletý – ak nie, test vymaž.)',
  'rodné číslo s dátumom narodenia v budúcnosti': 'Rodné číslo s dátumom narodenia v budúcnosti (o rok) web prijme bez hlášky.',
};

// -------------------------------------------------------------
// Pomocné funkcie
// -------------------------------------------------------------
const datum = dni => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + dni);
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
};

function formular(page) {
  const krok1 = page.locator('app-wizard-step1');
  const pole = id => page.locator(`[data-test-id="${id}"]`);
  // Obal poľa (Angular komponent) – v ňom je aj hláška
  const obal = id => krok1.locator('poistenie-fe-input-text, poistenie-fe-input-date').filter({ has: pole(id) });

  return {
    pole,
    obal,
    hlasky: () => krok1.locator('.invalid-feedback'),
    vek: (i, v) => pole(`Step1.age.${i}`).fill(v),
    osoby: async (n, veky = []) => {
      await pole('Step1.peopleCount').selectOption(String(n));
      for (const [i, v] of veky.entries()) await pole(`Step1.age.${i}`).fill(String(v));
    },
    datum: async (id, v) => {
      await pole(`Step1.${id}`).fill(v);
      await pole(`Step1.${id}`).press('Tab');
      // zavrie kalendár, aby neprekrýval ďalšie pole
      await krok1.getByRole('heading', { name: 'Údaje o ceste' }).click();
    },
    termin: async (od, po) => {
      await formular(page).datum('start', od);
      if (po !== undefined) await formular(page).datum('end', po);
    },
    klik: id => pole(id).click(),
    odosli: () => pole('Step1.submit').click(),
  };
}

// Formulár má ostať v kroku 1 a pri poli `id` ukázať hlášku `text`
async function ocakavajChybu(page, id, text) {
  const f = formular(page);
  await f.odosli();
  await test.step(`Pri poli ${id} je hláška „${text}“`, async () => {
    if (id) {
      await expect(f.obal(id).locator('.invalid-feedback'), `Hláška pri poli ${id}`).toHaveText(text);
      await expect(f.pole(id), `Pole ${id} je označené ako chybné`).toHaveClass(/\binvalid\b/);
    } else {
      await expect(f.hlasky().filter({ hasText: text }), `Hláška „${text}“`).toBeVisible();
    }
  });
  await test.step('Formulár ostal v kroku 1', async () => {
    await page.waitForTimeout(1_500); // daj stránke čas, ak by predsa len prešla ďalej
    await expect(page, 'Formulár so zlými údajmi nesmie pustiť do kroku 2').toHaveURL(/\/cestovne\/krok1/);
  });
}

// Formulár má prejsť do kroku 2 bez hlášok
async function ocakavajKrok2(page) {
  const f = formular(page);
  await f.odosli();
  await test.step('Formulár prešiel do kroku 2', async () => {
    const hlasky = async () => (await f.hlasky().allInnerTexts()).map(t => t.trim()).filter(Boolean).join(' | ');
    await expect(page.locator('app-wizard-step2'),
      'Platné údaje musia prejsť do kroku 2').toBeVisible({ timeout: 30_000 })
      .catch(async e => { throw new Error(`Formulár ostal v kroku 1. Hlášky: ${await hlasky() || '(žiadne)'}\n${e.message}`); });
  });
}

// Spustí test; pri známej chybe ho označí „očakávane padá“
function pripad(nazov, telo) {
  test(nazov, async ({ page }, testInfo) => {
    if (ZNAME_CHYBY[nazov]) {
      test.fail(true, `Známa chyba webu: ${ZNAME_CHYBY[nazov]}`);
      testInfo.annotations.push({ type: 'varovanie', description: `Známa chyba webu: ${ZNAME_CHYBY[nazov]}` });
    }
    test.setTimeout(120_000);
    await k.otvorKalkulacku(page);
    await telo(page, formular(page));
  });
}

// -------------------------------------------------------------
// 1. Zlé údaje → hláška a formulár ostane v kroku 1
// -------------------------------------------------------------
test.describe('Validácia – zlé údaje sa nepustia ďalej', () => {
  test.describe.configure({ mode: 'parallel' });

  const VEK = [
    ['prázdny vek', '', 'Zadajte vek.'],
    ['vek 17 (hlavný poistenec)', '17', 'Hlavný poistenec musí mať minimálne 18 rokov.'],
    ['vek 0 (hlavný poistenec)', '0', 'Hlavný poistenec musí mať minimálne 18 rokov.'],
    ['vek 100', '100', 'Maximálny vek je 99 rokov.'],
    ['vek 999', '999', 'Maximálny vek je 99 rokov.'],
    ['vek s písmenami (vložený)', 'abc', 'Zadajte vek.'],
  ];
  for (const [nazov, hodnota, hlaska] of VEK) {
    pripad(nazov, async (page, f) => {
      await f.vek(0, hodnota);
      await ocakavajChybu(page, 'Step1.age.0', hlaska);
    });
  }

  pripad('3 osoby, 2. bez veku', async (page, f) => {
    await f.osoby(3, [30, '', 5]);
    await ocakavajChybu(page, 'Step1.age.1', 'Zadajte vek.');
  });

  const DATUM = [
    ['odchod včera', f => f.termin(datum(-1)), 'Step1.start', 'Poistenie je možné uzatvoriť najskôr od dnes.'],
    ['prázdny odchod', f => f.termin(''), 'Step1.start', 'Zadajte dátum odchodu.'],
    ['prázdny príchod', f => f.datum('end', ''), 'Step1.end', 'Zadajte dátum príchodu.'],
    ['neexistujúci dátum 32.13.', f => f.termin('32.13.2026'), 'Step1.start', 'Zadajte dátum vo formáte DD.MM.RRRR.'],
    ['text namiesto dátumu', f => f.termin('zajtra'), 'Step1.start', 'Zadajte dátum vo formáte DD.MM.RRRR.'],
    ['príchod pred odchodom', f => f.termin(datum(10), datum(5)), 'Step1.end', 'Dátum príchodu nemôže byť skorší ako dátum odchodu.'],
  ];
  for (const [nazov, akcia, id, hlaska] of DATUM) {
    pripad(nazov, async (page, f) => {
      await f.vek(0, '30');
      await akcia(f);
      await ocakavajChybu(page, id, hlaska);
    });
  }

  pripad('celoročné – odchod včera', async (page, f) => {
    await f.klik('Step1.travelType.2');
    await f.vek(0, '30');
    await f.termin(datum(-1));
    await ocakavajChybu(page, 'Step1.start', 'Poistenie je možné uzatvoriť najskôr od dnes.');
  });

  pripad('výber krajiny bez krajiny', async (page, f) => {
    await f.klik('Step1.country');
    await f.vek(0, '30');
    await ocakavajChybu(page, null, 'Vyberte jednu z možností.');
  });
});

// -------------------------------------------------------------
// 2. Hraničné, ale platné údaje → krok 2
// -------------------------------------------------------------
test.describe('Validácia – hraničné platné údaje prejdú', () => {
  test.describe.configure({ mode: 'parallel' });

  pripad('vek 18', async (page, f) => { await f.vek(0, '18'); await ocakavajKrok2(page); });
  pripad('vek 99', async (page, f) => { await f.vek(0, '99'); await ocakavajKrok2(page); });
  pripad('dospelý + bábätko (vek 0)', async (page, f) => { await f.osoby(2, [30, 0]); await ocakavajKrok2(page); });
  pripad('8 osôb (maximum)', async (page, f) => { await f.osoby(8, [40, 38, 15, 12, 10, 8, 70, 68]); await ocakavajKrok2(page); });
  pripad('odchod dnes', async (page, f) => { await f.vek(0, '30'); await f.termin(datum(0), datum(3)); await ocakavajKrok2(page); });
  pripad('jednodňová cesta (príchod = odchod)', async (page, f) => { await f.vek(0, '30'); await f.termin(datum(5), datum(5)); await ocakavajKrok2(page); });
  pripad('celoročné od dnes', async (page, f) => { await f.klik('Step1.travelType.2'); await f.vek(0, '30'); await f.termin(datum(0)); await ocakavajKrok2(page); });
  // Kontakt sa len vpíše a skontroluje – formulár sa s ním NEodošle
  pripad('platný e-mail a telefón bez hlášky', async (page, f) => {
    await f.pole('Step1.contact.email').fill('test@example.com');
    await f.pole('Step1.contact.phone').fill('0900123456');
    await f.pole('Step1.contact.phone').press('Tab');
    await expect(f.obal('Step1.contact.email').locator('.invalid-feedback')).toHaveCount(0);
    await expect(f.obal('Step1.contact.phone').locator('.invalid-feedback')).toHaveCount(0);
  });
});

// -------------------------------------------------------------
// 3. Správanie formulára
// -------------------------------------------------------------
test.describe('Validácia – správanie formulára', () => {
  test.describe.configure({ mode: 'parallel' });

  pripad('oprava veku skryje hlášku a formulár prejde', async (page, f) => {
    await f.vek(0, '10');
    await ocakavajChybu(page, 'Step1.age.0', 'Hlavný poistenec musí mať minimálne 18 rokov.');
    await f.vek(0, '30');
    await expect(f.obal('Step1.age.0').locator('.invalid-feedback'), 'Hláška po oprave zmizne').toHaveCount(0);
    await ocakavajKrok2(page);
  });

  pripad('do veku sa nedajú napísať písmená', async (page, f) => {
    await f.pole('Step1.age.0').pressSequentially('a3b0c', { delay: 50 });
    await expect(f.pole('Step1.age.0')).toHaveValue('30');
  });

  pripad('počet osôb = počet políčok pre vek', async (page, f) => {
    for (const n of [1, 4, 8, 2]) {
      await f.osoby(n);
      await expect(page.locator('[data-test-id^="Step1.age."]'), `${n} osôb → ${n} políčok pre vek`).toHaveCount(n);
    }
  });

  pripad('celoročné skryje dátum príchodu', async (page, f) => {
    await expect(f.pole('Step1.end')).toBeVisible();
    await f.klik('Step1.travelType.2');
    await expect(f.pole('Step1.end')).toBeHidden();
    await f.klik('Step1.travelType.1');
    await expect(f.pole('Step1.end')).toBeVisible();
  });
});

// -------------------------------------------------------------
// 4. Kontakt a dlhé / vzdialené cesty – čo má web urobiť
// -------------------------------------------------------------
test.describe('Validácia – kontakt a limity cesty', () => {
  test.describe.configure({ mode: 'parallel' });

  // Kontakt je nepovinný, ale s chybným formátom sa nemá odoslať.
  // Neplatné údaje (nie skutočné) – ak by ich web odoslal, nikoho nezasiahnu.
  pripad('neplatný e-mail', async (page, f) => {
    await f.vek(0, '30');
    await f.pole('Step1.contact.email').fill('neplatny@');
    await ocakavajChybu(page, 'Step1.contact.email', 'Zadajte e-mail v správnom formáte.');
  });
  pripad('neplatný telefón', async (page, f) => {
    await f.vek(0, '30');
    await f.pole('Step1.contact.phone').fill('123');
    await ocakavajChybu(page, 'Step1.contact.phone', 'Zadajte telefón v správnom formáte.');
  });

  // Ak krok 1 vzdialenú / príliš dlhú cestu prijme, krok 2 má ukázať
  // ponuky alebo zrozumiteľné vysvetlenie – nie len všeobecnú chybu.
  for (const [nazov, od, po] of [['odchod o 2 roky', 730, 735], ['jednorazová cesta 400 dní', 1, 400]]) {
    pripad(nazov, async (page, f) => {
      await f.vek(0, '30');
      await f.termin(datum(od), datum(po));
      await f.odosli();
      const krok2 = page.locator('app-wizard-step2');
      const vKroku1 = await krok2.waitFor({ timeout: 30_000 }).then(() => false, () => true);
      if (vKroku1) return; // krok 1 to odmietol – v poriadku
      // počkáme, kým sa ponuky dotočia
      await expect(krok2.locator('.spinner-border')).toHaveCount(0, { timeout: 90_000 });
      const ponuky = await krok2.locator('article[data-test-id^="Step2.CalculationResult."]').count();
      const vseobecnaChyba = await krok2.getByText('Niektoré ponuky sa nepodarilo načítať').isVisible();
      expect(vseobecnaChyba && ponuky <= 1,
        `Krok 2 ukázal ${ponuky} ponúk a len všeobecnú chybu „Niektoré ponuky sa nepodarilo načítať“ – ` +
        'používateľ nevie, čo urobil zle. Web má takú cestu odmietnuť už v kroku 1 alebo ju vysvetliť.').toBe(false);
    });
  }
});


// =============================================================
// KROK 3 – Doplňujúce údaje
// =============================================================

const VEK = 30; // vek poisteného v kroku 1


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
    // Pri niektorých produktoch sa otvorí okno „Porovnanie produktov“ s ponukou
    // drahšieho produktu tej istej poisťovne → „Pokračovať s <vybraný produkt>“
    const porovnanie = page.locator('.modal.show').filter({ hasText: 'Porovnanie produktov' });
    await expect(async () => {
      if (await porovnanie.isVisible()) {
        await porovnanie.getByRole('button', { name: /^Pokračovať s/ }).click({ timeout: 5_000 });
      } else if (page.url().includes('krok2')) {
        await tlacidlo.click({ timeout: 5_000 });
      }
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
function pripadKrok3(nazov, telo) {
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

  pripadKrok3('prázdny formulár – hlášky pri povinných poliach', async (page, f) => {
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

  pripadKrok3('zlé formáty – e-mail, meno, telefón, PSČ, číslo domu', async (page, f) => {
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

  pripadKrok3('rodné číslo – tvar, kontrolná číslica, neexistujúci dátum', async (page, f) => {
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

  pripadKrok3(`rodné číslo poisteného musí sedieť s vekom ${VEK} rokov`, async (page, f) => {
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
  pripadKrok3('platné údaje bez hlášky (bez odoslania)', async (page, f) => {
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

  pripadKrok3('„Nastaviť zhodné s poistníkom“ prenesie údaje', async (page, f) => {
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

  pripadKrok3('právnická osoba – IČO a obchodné meno', async (page, f) => {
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
  pripadKrok3('poistník mladší ako 18 rokov', async (page, f) => {
    await f.odosliSChybou();
    await f.vpis('Step3.holder.personalNumber', rodneCislo(narodenie(16, -10)));
    await expect(f.hlaska('Step3.holder.personalNumber'), 'Poistník musí byť plnoletý').toHaveText(/\S/);
  });

  pripadKrok3('rodné číslo s dátumom narodenia v budúcnosti', async (page, f) => {
    await f.odosliSChybou();
    const buduce = new Date();
    buduce.setFullYear(buduce.getFullYear() + 1);
    await f.vpis('Step3.holder.personalNumber', rodneCislo(buduce));
    await expect(f.hlaska('Step3.holder.personalNumber'), 'Dátum narodenia nesmie byť v budúcnosti').toHaveText(/\S/);
  });
});
