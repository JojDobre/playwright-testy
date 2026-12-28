// =============================================================
// Kalkulačka Európskej cestovnej poisťovne – https://www.europska.sk/online-poistenie
// =============================================================
//
// Kalkulačka sa vyplní DVAKRÁT:
//   základ   – len Liečebné náklady
//   komplex  – Liečebné náklady + Storno + Batožina + Zodpovednosť
//              (pri jednorazovej ceste aj cena zájazdu 500 €)
//
// Jednorazová cesta (typCesty 1):
//   krajina  → rovnaká krajina v zozname destinácií (Európska ju píše VEĽKÝMI písmenami)
//   zóna     → zástupná krajina (Európska zóny v zozname nemá):
//              Európa → NEMECKO, Celý svet → USA, Svet bez USA a Kanady → THAJSKO
//
// Celoročné poistenie (typCesty 2):
//   políčko „Chcem ročné poistenie“, platí vždy pre CELÝ SVET,
//   začiatok = zajtra. Počíta sa DVAKRÁT: jedna cesta max. 45 dní
//   (porovnáva sa s poistenie.sk) a max. 90 dní (produkty s príponou
//   „(90 DNI)“ – ak ich poistenie.sk nemá, zapíše sa len varovanie).
//
// Účel cesty:  turistika → „oddych“, pracovná → „služobná“ (nemanuálna / manuálna)
//
// Ceny sa čítajú z atribútu data-price výsledkov (napr. "154.01").
// Názvy produktov sa porovnávajú normalizované (bez diakritiky, veľkými písmenami).

const { test, expect } = require('@playwright/test');
const { cenaVCentoch, normalizuj } = require('./kalkulacka');

const URL = 'https://www.europska.sk/online-poistenie';
const CENA_ZAJAZDU = '500';
const DLZKY_CESTY_ROCNE = [45, 90]; // prvá sa porovnáva s poistenie.sk, ďalšie sú varianty
const PRIPONA_VARIANTU = dlzka => ` (${dlzka} DNI)`;
const MAX_OSOB = 10;          // v zoznamoch počtu osôb je 0–10

// Vekové pásma Európskej: dospelí 18–69, deti 0–17, seniori 70+
const DIETA_DO = 17;
const SENIOR_OD = 70;

// Zóny poistenie.sk → zástupná krajina v zozname Európskej
const ZONY = {
  252: 'NEMECKO',
  253: 'SPOJENÉ ŠTÁTY AMERICKÉ',
  254: 'THAJSKO',
};

// Názvy krajín, ktoré sa na poistenie.sk a v Európskej líšia
const ALIASY = {
  'USA': 'SPOJENÉ ŠTÁTY AMERICKÉ',
  'Ruská federácia (Rusko) - Európska časť': 'RUSKO',
  'Ruská federácia (Rusko) - Neeurópska časť': 'RUSKO',
  'Srílanka': 'SRÍ LANKA',
  'Južná Kórea': 'KÓREA',
  'Veľká Británia': 'VEĽKÁ BRITÁNIA',
};

// Názov produktu na webe Európskej → názov na poistenie.sk (oba normalizované).
// null = poistenie.sk tento produkt nepredáva → neporovnáva sa.
// Názvy, ktoré tu nie sú, sa porovnávajú tak, ako sú.
const NAZVY = {
  'LIECEBNE NAKLADY PLUS': 'POISTENIE LIECEBNYCH NAKLADOV PLUS',
  'KOMPLEXNE CESTOVNE POISTENIE STANDARD': 'KOMPLEXNE CESTOVNE POISTENIE',
  'ROCNE CESTOVNE POISTENIE': 'CESTOVNE POISTENIE - ROCNE',
  'ROCNE LIECEBNE NAKLADY': 'POISTENIE LIECEBNYCH NAKLADOV - ROCNE',
  'ROCNE KOMPLEXNE CESTOVNE POISTENIE PLUS': null,
  'ROCNE KOMPLEXNE CESTOVNE POISTENIE - VIP': null,
};

const KRYTIA = {
  zaklad: ['#obj_form_pokryt_ln'],
  komplex: ['#obj_form_pokryt_ln', '#obj_form_pokryt_storno', '#obj_form_pokryt_batozina', '#obj_form_pokryt_zodpovednost'],
};
const VSETKY_KRYTIA = KRYTIA.komplex;

// Čo Európska online nevie → test sa preskočí s týmto dôvodom
function nepodporovane(scenar) {
  const osoby = pocty(scenar.veky);
  if (Object.values(osoby).some(n => n > MAX_OSOB)) return `Európska: viac ako ${MAX_OSOB} osôb v jednej skupine`;
  if (scenar.typCesty === 2 && osoby.seniorov) return `Európska: ročné poistenie sa nedá uzavrieť pre seniora (${SENIOR_OD}+)`;
  return null;
}

function pocty(veky) {
  return {
    dospelych: veky.filter(v => v > DIETA_DO && v < SENIOR_OD).length,
    deti: veky.filter(v => v <= DIETA_DO).length,
    seniorov: veky.filter(v => v >= SENIOR_OD).length,
  };
}

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function terminIso(dni) {
  const od = new Date();
  od.setHours(12, 0, 0, 0);
  od.setDate(od.getDate() + 1);
  const doo = new Date(od);
  doo.setDate(od.getDate() + dni - 1);
  return { od: iso(od), do: iso(doo) };
}

const ciel = scenar => scenar.destinacia.zona
  ? ZONY[scenar.destinacia.zona]
  : (ALIASY[scenar.destinacia.nazov] ?? scenar.destinacia.nazov);

// -------------------------------------------------------------
// Destinácia (len jednorazová cesta)
// -------------------------------------------------------------
// Zoznam je select2 nad <select id="ecp_obj_destination_selector">,
// ktorý má onchange="checkCoverage()". Hodnotu nastavíme cez jQuery
// (rovnako ako to robí select2) – je to spoľahlivejšie ako klikanie.

// Cookie lišta: kým nie je potvrdená, stránka nemusí načítať všetko
async function potvrdCookies(page) {
  const tlacidlo = page.getByRole('button', { name: /prijať|súhlas|akceptovať|povoliť všetk|accept|allow all/i }).first();
  await tlacidlo.click({ timeout: 5_000 }).catch(() => {});
}

// Výber krajiny klikaním: otvoriť select2, napísať názov, kliknúť na výsledok
async function vyberCezSelect2(page, scenar) {
  const hladam = normalizuj(ciel(scenar));
  const otvor = page.locator('#ecp_obj_destination_selector + .select2, #select2-ecp_obj_destination_selector-container').first();
  if (!(await otvor.count())) throw new Error(`Európska: zoznam destinácií je prázdny a select2 sa nenašiel.\n${await popisStranky(page)}`);
  await otvor.click();

  const hladanie = page.locator('.select2-container--open .select2-search__field');
  if (await hladanie.count()) await hladanie.fill(ciel(scenar));

  const vysledky = page.locator('.select2-container--open .select2-results__option');
  await expect.poll(async () => (await vysledky.allInnerTexts()).filter(t => !/hľadá|načítava|searching|loading/i.test(t)).length,
    { timeout: 15_000 }).toBeGreaterThan(0).catch(() => {});
  const texty = (await vysledky.allInnerTexts()).map(t => t.trim());
  const i = [texty.findIndex(t => normalizuj(t) === hladam), texty.findIndex(t => normalizuj(t).startsWith(hladam))].find(x => x >= 0);
  if (i === undefined) {
    throw new Error(`Európska: v zozname destinácií som nenašiel „${ciel(scenar)}“ ani klikaním. ` +
      `Select2 ponúka (${texty.length}): ${texty.slice(0, 40).join(', ')}\n${await popisStranky(page)}`);
  }
  await vysledky.nth(i).click();
}

// Čo je na stránke – do chybovej hlášky, keď sa niečo nenájde
async function popisStranky(page) {
  const info = await page.evaluate(() => ({
    url: location.href,
    selectov: document.querySelectorAll('#ecp_obj_destination_selector').length,
    moznosti: document.querySelectorAll('#ecp_obj_destination_selector option').length,
    jquery: typeof window.jQuery,
    coverageData: typeof window.coverageData,
    text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 400),
  }));
  return `Stránka: ${info.url} | selectov: ${info.selectov}, možností: ${info.moznosti}, jQuery: ${info.jquery}, ` +
    `coverageData: ${info.coverageData}\nText: ${info.text}`;
}

async function vyberDestinaciu(page, scenar) {
  const hladam = normalizuj(ciel(scenar));
  const citaj = () => page.locator('#ecp_obj_destination_selector option').evaluateAll(
    opts => opts.map(o => ({ value: o.value, text: o.textContent.trim() })).filter(o => o.value && o.text));

  // Krajiny sa do zoznamu môžu dopĺňať až po načítaní stránky → chvíľu čakáme
  await expect.poll(async () => (await citaj()).length, { timeout: 15_000 })
    .toBeGreaterThan(50).catch(() => {});
  let moznosti = await citaj();

  // Záloha: zoznam je stále prázdny → vyberieme krajinu klikaním v select2
  if (moznosti.length < 50) {
    await vyberCezSelect2(page, scenar);
    moznosti = await citaj();
    if (moznosti.length < 50) { // krajina je vybraná klikaním, <select> zostal prázdny
      await potvrdUpozornenie(page);
      return ciel(scenar);
    }
  }

  const aktualna = await page.locator('#ecp_obj_destination_selector').inputValue().catch(() => '');
  const vyber = moznosti.find(o => o.value === aktualna && normalizuj(o.text) === hladam)
    ?? moznosti.find(o => normalizuj(o.text) === hladam)
    ?? moznosti.find(o => normalizuj(o.text).startsWith(hladam))
    ?? moznosti.find(o => hladam.startsWith(normalizuj(o.text)));
  if (!vyber) {
    throw new Error(`Európska: v zozname destinácií som nenašiel „${ciel(scenar)}“. ` +
      `Zoznam ponúka (${moznosti.length}): ${moznosti.map(o => o.text).join(', ')}\n${await popisStranky(page)}`);
  }

  const kategoria = await page.evaluate(id => {
    // eslint-disable-next-line no-undef
    $('#ecp_obj_destination_selector').val(id).trigger('change');
    // eslint-disable-next-line no-undef
    return typeof coverageData !== 'undefined' && coverageData[id] ? Number(coverageData[id].kategoria) : null;
  }, vyber.value);

  // kategória 2 = krajina, kam Európska nepoistí (sankcie a pod.)
  if (kategoria === 2) {
    throw new Error(`Európska nepoistí cestu do krajiny ${vyber.text} (kategória 2 – poistenie nie je možné uzavrieť)`);
  }

  await potvrdUpozornenie(page);
  return vyber.text;
}

// Kategória krajiny 3/4 = upozornenie, ktoré treba potvrdiť (OK)
async function potvrdUpozornenie(page) {
  const upozornenie = page.locator('#dialog_warning_coverage');
  await upozornenie.waitFor({ state: 'visible', timeout: 2_000 }).catch(() => {});
  if (await upozornenie.isVisible().catch(() => false)) {
    await upozornenie.locator('.dialog_bt_zrusit').click();
  }
}

// -------------------------------------------------------------
// Výsledky
// -------------------------------------------------------------

// -------------------------------------------------------------
// Captcha („príliš veľa požiadaviek“)
// -------------------------------------------------------------
// Európska po veľa vyhľadávaniach z jednej IP adresy chce captchu.
// Test ju NEOBCHÁDZA:
//   – s viditeľným prehliadačom (--headed) počká, kým ju vyriešiš ručne
//     (max. CAKANIE_NA_CAPTCHU), a pokračuje,
//   – bez viditeľného prehliadača sa test preskočí s dôvodom „captcha“.
const CAKANIE_NA_CAPTCHU = 5 * 60_000;
const nastavenia = { captchaJeChyba: false }; // helpers/ziskanie.js nastaví true
const jeCaptcha = async page => /príliš veľa požiadaviek/i.test(await page.locator('body').innerText().catch(() => ''));

async function vyriesCaptchu(page) {
  const viditelny = test.info().project.use.headless === false;
  if (!viditelny) {
    const dovod = 'Európska chce captchu (príliš veľa požiadaviek) – spusti neskôr alebo s --headed a vyrieš ju ručne';
    // Porovnanie so všetkými poisťovňami nechce preskočiť celý test, len zapísať chybu Európskej
    if (nastavenia.captchaJeChyba) throw new Error(dovod);
    test.skip(true, dovod);
  }
  console.log('\n>>> Európska chce captchu – vyrieš ju v otvorenom prehliadači, test počká max. 5 minút.\n');
  test.info().annotations.push({ type: 'varovanie', description: 'Európska: captcha vyriešená ručne' });
  await expect.poll(() => jeCaptcha(page), {
    message: 'Európska: captcha nebola vyriešená do 5 minút', timeout: CAKANIE_NA_CAPTCHU, intervals: [2_000],
  }).toBe(false);
}

async function precitajVysledky(page) {
  const vysledky = page.locator('#obj_form_ponukane_produkty');
  const produkty = vysledky.locator('.product_item');
  const nenaslo = page.locator('.calc_ret_not_found');

  const stav = async () => {
    if (await jeCaptcha(page)) return 'captcha';
    if (await nenaslo.first().isVisible().catch(() => false)) return 'nenaslo';
    if (/Vyhľadávajú sa vhodné produkty/.test(await page.locator('body').innerText())) return 'caka';
    return (await produkty.count()) > 0 ? 'ok' : 'caka';
  };
  const pockaj = () => expect.poll(stav, { message: 'Európska: výsledky sa nezobrazili', timeout: 60_000 }).not.toBe('caka');

  await pockaj();
  if (await stav() === 'captcha') {
    await vyriesCaptchu(page);
    // Po captche výsledky niekedy nie sú → vyhľadať ešte raz
    if (await stav() !== 'ok') await page.locator('#obj_form_bt_step_3').click().catch(() => {});
    await pockaj();
    if (await stav() === 'captcha') throw new Error('Európska: captcha sa objavila znova');
  }
  if (await nenaslo.first().isVisible().catch(() => false)) {
    // neponuka = odpoveď webu, nie zlyhanie testu (helpers/ziskanie.js)
    throw Object.assign(new Error(`Európska nenašla žiadny produkt: ${(await nenaslo.first().innerText()).replace(/\s+/g, ' ').trim()}`), { neponuka: true });
  }

  const ceny = {};
  for (const produkt of await produkty.all()) {
    const nazov = (await produkt.locator('.header_product').first().innerText()).trim();
    const cena = await produkt.locator('[id$="_price"][data-price]').first().getAttribute('data-price');
    const kluc = normalizuj(nazov);
    const naPoistenie = kluc in NAZVY ? NAZVY[kluc] : kluc;
    if (naPoistenie) ceny[naPoistenie] = cenaVCentoch(cena);
  }
  return ceny; // { 'KOMPLEXNE CESTOVNE POISTENIE PLUS': 2345, ... }
}

// -------------------------------------------------------------
// Jeden výpočet (základ alebo komplex)
// -------------------------------------------------------------

// Služobná cesta: manuálna / nemanuálna práca (ovplyvňuje cenu, preto sa výber overí)
async function vyberCharakter(page, rocne, hodnota) {
  const charakter = page.locator(rocne ? '#obj_form_charakter_rocna' : '#obj_form_charakter_jednorazova');
  await expect(charakter, 'Európska: výber „manuálna / nemanuálna práca“ sa po zvolení trvania nezobrazil')
    .toBeVisible({ timeout: 10_000 });
  if (await charakter.evaluate(el => el.tagName === 'SELECT')) await charakter.selectOption(hodnota);
  else await charakter.evaluate((el, v) => { window.jQuery(el).val(v).trigger('change'); }, hodnota);
  await expect(charakter, 'Európska: charakter práce sa nenastavil').toHaveValue(hodnota);
}

async function vypocet(page, scenar, druh, dlzkaCesty = DLZKY_CESTY_ROCNE[0]) {
  const rocne = scenar.typCesty === 2;
  const osoby = pocty(scenar.veky);
  const pracovna = scenar.ucel === 2 || scenar.ucel === 4;

  await test.step('Otvorenie kalkulačky Európskej', async () => {
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await expect(page.locator('#ecp_obj_destination_selector'),
      'Európska: kalkulačka sa nenačítala (stránka je zablokovaná alebo sa zmenila)')
      .toBeAttached({ timeout: 30_000 });
    await page.waitForFunction(() => typeof window.jQuery === 'function', null, { timeout: 15_000 });
    await potvrdCookies(page);
    if (await jeCaptcha(page)) await vyriesCaptchu(page);
  });

  if (rocne) {
    await test.step('Celoročné poistenie (celý svet)', async () => {
      await page.locator('#obj_form_chcem_rocne_poistenie').check();
    });
  } else {
    await test.step(`Destinácia: ${scenar.destinacia.nazov ?? `zóna ${scenar.destinacia.zona}`} → ${ciel(scenar)}`,
      () => vyberDestinaciu(page, scenar));
  }

  await test.step(pracovna ? 'Služobná cesta' : 'Cesta za oddychom',
    () => page.locator(pracovna ? '#obj_form_produkt_sluzobna' : '#obj_form_produkt_oddych').check());

  // Najprv trvanie – až po ňom web ukáže výber charakteru práce
  await test.step(rocne ? 'Trvanie: 12 mesiacov' : 'Trvanie: jednorazová', () =>
    page.locator(rocne ? '#obj_form_produkt_trvanie_rocna' : '#obj_form_produkt_trvanie_jednorazova').check());

  if (pracovna) {
    await test.step(`Charakter práce: ${scenar.ucel === 4 ? 'manuálna' : 'nemanuálna'}`,
      () => vyberCharakter(page, rocne, scenar.ucel === 4 ? 'manualny' : 'nemanualny'));
  }

  if (rocne) {
    const od = terminIso(1).od;
    const dostupna = await test.step(`Ročné od ${od}, cesty max. ${dlzkaCesty} dní`, async () => {
      await page.locator('#obj_form_trvanie_rocna_od').fill(od);
      // Pri manuálnej práci stránka sama vyberie 45 dní a 90 zakáže
      const dlzka = page.locator(`#obj_form_trvanie_cesty_${dlzkaCesty}`);
      if (!(await dlzka.isEnabled())) return false;
      await dlzka.check();
      return true;
    });
    if (!dostupna) return null; // táto dĺžka cesty sa pre scenár nedá zvoliť
  } else {
    const termin = terminIso(scenar.dni);
    await test.step(`Jednorazová cesta ${termin.od} – ${termin.do}`, async () => {
      await page.locator('#obj_form_trvanie_jednorazova_od').fill(termin.od);
      await page.locator('#obj_form_trvanie_jednorazova_do').fill(termin.do);
    });
  }

  await test.step(`Krytie: ${druh === 'zaklad' ? 'len liečebné náklady' : 'LN + storno + batožina + zodpovednosť'}`, async () => {
    for (const selektor of VSETKY_KRYTIA) {
      await page.locator(selektor).setChecked(KRYTIA[druh].includes(selektor));
    }
  });

  await test.step(`Osoby: dospelí ${osoby.dospelych}, deti ${osoby.deti}, seniori ${osoby.seniorov}`, async () => {
    await page.locator('#obj_form_bt_step_2').click();
    const bezPotrieb = page.locator('#dialog_bez_potrieb');
    if (await bezPotrieb.isVisible().catch(() => false)) await bezPotrieb.locator('.dialog_bt_pokracovat').click();

    await expect(page.locator('#obj_form_pocet_dospelych')).toBeVisible();
    await page.locator('#obj_form_pocet_dospelych').selectOption(String(osoby.dospelych));
    await page.locator('#obj_form_pocet_deti').selectOption(String(osoby.deti));
    await page.locator('#obj_form_pocet_seniorov').selectOption(String(osoby.seniorov));

    if (druh === 'komplex' && !rocne) {
      const cena = page.locator('#obj_form_cena_zajazdu');
      await expect(cena).toBeVisible();
      await cena.fill(CENA_ZAJAZDU);
      await cena.dispatchEvent('change');
    }
  });

  return test.step('Vyhľadanie produktov a čítanie cien', async () => {
    await page.locator('#obj_form_bt_step_3').click();
    return precitajVysledky(page);
  });
}

// -------------------------------------------------------------
// Celá kalkulácia: základ + komplex
// -------------------------------------------------------------

async function vypocitajEuropska(page, scenar) {
  const dlzky = scenar.typCesty === 2 ? DLZKY_CESTY_ROCNE : [undefined];
  const ceny = {};

  for (const [i, dlzka] of dlzky.entries()) {
    const nazov = dlzka ? ` – cesty max. ${dlzka} dní` : '';
    const zaklad = await test.step(`Európska – základ (liečebné náklady)${nazov}`, () => vypocet(page, scenar, 'zaklad', dlzka));
    const komplex = await test.step(`Európska – komplex (LN + storno + batožina + zodpovednosť)${nazov}`, () => vypocet(page, scenar, 'komplex', dlzka));
    if (!zaklad && !komplex) {
      test.info().annotations.push({ type: 'poznámka', description: `Európska: variant ${dlzka} dní sa pre tento scenár nedá zvoliť` });
      continue;
    }
    // Prvá dĺžka = hlavné porovnanie, ďalšie dostanú príponu „(90 DNI)“
    for (const [produkt, cena] of Object.entries({ ...zaklad, ...komplex })) {
      ceny[i === 0 ? produkt : produkt + PRIPONA_VARIANTU(dlzka)] = cena;
    }
  }
  return ceny;
}

// Produkty, ktoré poistenie.sk nemusí mať (varianty ročného poistenia) –
// ak chýbajú na poistenie.sk, je to len varovanie, nie chyba
const volitelny = produkt => DLZKY_CESTY_ROCNE.slice(1).some(d => produkt.endsWith(PRIPONA_VARIANTU(d)));

module.exports = { vypocitajEuropska, nepodporovane, volitelny, nastavenia };
