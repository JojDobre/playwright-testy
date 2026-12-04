
const { test, expect } = require('@playwright/test');

test.setTimeout(120000);

test('Poistenie.sk - vyplnenie cestovného poistenia', async ({ page }) => {

  // =====================================
  // TESTOVACIE ÚDAJE
  // =====================================

  const data = {
    country: 'Rakúsko',
    departure: '2.12.2026',
    arrival: '8.12.2026',
    people: '1',
    age: '25',
    email: 'sk.retcher1@gmail.com',
    phone: '0910333222'
  };

  // =====================================
  // 1. OTVORENIE LANDING PAGE
  // =====================================

  await page.goto('https://devnove.poistenie.sk/cestovne/', {
    waitUntil: 'domcontentloaded'
  });

  const startButton = page.locator('[data-element="travel-element"]');

  await expect(startButton).toBeVisible({ timeout: 15000 });
  await expect(startButton).toBeEnabled();

  await startButton.click();

  console.log('1. Kliknuté na NOVÉ Poistiť online.');

  // =====================================
  // 2. PRECHOD NA KROK 1
  // =====================================

  await expect(page).toHaveURL(/\/cestovne\/krok1/);

  await page.locator('app-wizard-step1').waitFor({
    state: 'visible'
  });

  console.log('2. Kalkulačka krok 1 načítaná.');

  // =====================================
  // 3. KAM CESTUJEM
  // =====================================

  await page.locator('[data-test-id="Step1.country"]').click();

  console.log('3. Dropdown krajiny otvorený.');

  await page.getByText(data.country, { exact: true }).click();

  console.log('4. Krajina vybratá:', data.country);

  // =====================================
  // 4. ÚČEL CESTY
  // =====================================

  await page.locator('[data-test-id="Step1.purpose.1"]').click();

  console.log('5. Účel cesty: Turistika, dovolenka.');

  // =====================================
  // 5. TYP POISTENIA
  // =====================================

  await page.locator('[data-test-id="Step1.travelType.1"]').click();

  console.log('6. Typ poistenia: Jednorazová cesta.');

  // =====================================
  // 6. TERMÍN CESTY
  // =====================================

  await page.locator('[data-test-id="Step1.start"]').fill(data.departure);
  await page.locator('[data-test-id="Step1.end"]').fill(data.arrival);

  await page.locator('[data-test-id="Step1.end"]').press('Tab');

  console.log('7. Termín cesty vyplnený.');

  // =====================================
  // 7. POČET OSÔB
  // =====================================

  await page.locator('[data-test-id="Step1.peopleCount"]')
    .selectOption(data.people);

  console.log('8. Počet osôb:', data.people);

  // =====================================
  // 8. VEK
  // =====================================

  await page.locator('[data-test-id="Step1.age.0"]').fill(data.age);

  console.log('9. Vek:', data.age);

  // =====================================
  // 9. KONTAKTNÉ ÚDAJE
  // =====================================

  await page.locator('[data-test-id="Step1.contact.email"]').fill(data.email);
  await page.locator('[data-test-id="Step1.contact.phone"]').fill(data.phone);

  console.log('10. Kontaktné údaje vyplnené.');

  // =====================================
  // 10. KONTROLA VYPLNENIA
  // =====================================

  await expect(page.locator('[data-test-id="Step1.start"]'))
    .toHaveValue(data.departure);

  await expect(page.locator('[data-test-id="Step1.end"]'))
    .toHaveValue(data.arrival);

  await expect(page.locator('[data-test-id="Step1.age.0"]'))
    .toHaveValue(data.age);

  await expect(page.locator('[data-test-id="Step1.contact.email"]'))
    .toHaveValue(data.email);

  // =====================================
  // 11. VÝPOČET CIEN
  // =====================================

  console.log('11. Odosielam formulár...');

  await page.locator('[data-test-id="Step1.submit"]').click();

  const step2 = page.locator('app-wizard-step2');

  await expect(step2).toBeVisible({ timeout: 60000 });

  // =====================================
  // 12. KONTROLA VÝSLEDKOV
  // =====================================

  const cards = page.locator('.calculation-result-card');

  // Počkáme na minimálne jednu kartu
  await expect(cards.first()).toBeVisible();

  // Počkáme, kým zmizne spinner
  await expect(
    cards.first().locator('.spinner-border')
  ).toHaveCount(0);

  // Počkáme, kým sa zobrazí cena
  await expect(
    cards.first().locator('.calculation-result-price')
  ).toBeVisible();

  // Až teraz získame počet výsledkov
  const count = await cards.count();

  console.log(`Počet nájdených kariet: ${count}`);

  // Diagnostika prvej karty
  //const firstCard = cards.first();

  //console.log('\n========== PRVÁ KARTA ==========');

  //console.log('TEXT:');
  //console.log(await firstCard.innerText());

  //console.log('\nHTML:');
  //console.log(
    //await firstCard.evaluate(el => el.outerHTML)
  //);

  console.log('================================');

  // =====================================
  // 12.1 kontrola tlačidiel na kúpu
  // =====================================

  for (let i = 0; i < count; i++) {
    const card = cards.nth(i);

    const buyButton = card.locator('.calculation-result-submit');

    await expect(buyButton).toBeVisible();
    await expect(buyButton).toBeEnabled();
  }


  // =====================================
  // 13. VÝPIS PRODUKTOV A CIEN
  // =====================================

  console.log('\n========== VÝSLEDKY POISTENIA ==========');

  for (let i = 0; i < count; i++) {

    const card = cards.nth(i);

    const provider = await card.locator(
      '.calculation-result-provider-name'
    ).innerText().catch(() => 'Poisťovňa nezistená');

    const product = await card.locator(
      '.calculation-result-product-divider'
    ).innerText().catch(() => 'Balík nezistený');

    const price = await card.locator(
      '.calculation-result-price'
    ).innerText().catch(() => 'Cena nezistená');

    console.log(`${i + 1}. ${provider} | ${product} | ${price}`);
  }

  console.log('========================================\n');


  // =====================================
  // 14. SCREENSHOT
  // =====================================

  await page.screenshot({
    path: 'test-results/travel-poistenie-vysledky.png',
    fullPage: true
  });

  console.log('Screenshot uložený.');
});
