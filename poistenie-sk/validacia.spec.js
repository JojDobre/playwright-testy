// =============================================================
// Validácia formulára v kroku 1 na poistenie.sk
// =============================================================
//
// Overuje, či kalkulácia odmietne nesprávne údaje a pustí ďalej správne.
// Beží v projekte „poistenie“ (desktop Chrome). Ceny sa nenačítavajú,
// stačí zistiť, či formulár ostal v kroku 1 alebo prešiel do kroku 2.
//
// 1. Zlé údaje → formulár ostane v kroku 1, pri SPRÁVNOM poli je
//    SPRÁVNA hláška a pole je označené ako chybné
//    (prázdny vek, vek pod 18 / nad 99, text namiesto veku, dátum
//    v minulosti, zlý formát dátumu, príchod pred odchodom, nevybraná krajina…)
// 2. Hraničné, ale platné údaje → formulár prejde do kroku 2
//    (vek 18 a 99, dieťa s vekom 0, 8 osôb, odchod dnes, jednodňová cesta…)
// 3. Správanie formulára – oprava chyby hlášku skryje, do veku sa nedajú
//    napísať písmená, počet osôb mení počet políčok pre vek
// 4. Kontakt (nepovinný) a dlhé/vzdialené cesty – čo má web urobiť
//
// ZNAME_CHYBY: chyby webu, o ktorých už vieme. Test je označený ako
// „očakávane padá“ (test.fail) – výsledok je zelený, kým chyba trvá.
// Keď ju vývojári opravia, test zčervenie s „expected to fail“ – vtedy
// riadok zo ZNAME_CHYBY vymaž.
//
// Spustenie:  npm run test:validacia        (UI: npm run test:validacia:ui)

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
