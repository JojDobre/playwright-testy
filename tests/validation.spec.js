const { test, expect } = require('@playwright/test');

test('Overenie validácii - ziadne udaje', async ({ page }) => {

  // Otvorenie aplikácie
  await page.goto('http://localhost:3000');

  //Precistenie localStorage
  await page.evaluate(() => {
    localStorage.clear();
  });

  await page.reload();

  // Odoslanie formulára
  await page.getByRole('button', {
    name: 'Uložiť zákazníka'
  }).click();

  await expect(
    page.locator('#customer-list')
  ).toContainText('Zatiaľ tu nie sú žiadni zákazníci.');


  // Kontrola HTML validácie prvého povinného poľa
  const firstName = page.locator('#firstName');
  await expect(firstName).toBeFocused();
  await expect(firstName).toHaveJSProperty(
    'validity.valueMissing',
    true
  );

});


test('Overenie validácii - zly format emailu', async ({ page }) => {

  // Otvorenie aplikácie
  await page.goto('http://localhost:3000');

  //Precistenie localStorage
  await page.evaluate(() => {
    localStorage.clear();
  });

  await page.reload();

  // Vyplnenie formulára
  await page.locator('#firstName').fill('Peter');
  await page.locator('#lastName').fill('Novák');
  await page.locator('#email').fill('adam123');

  // Odoslanie formulára
  await page.getByRole('button', {
    name: 'Uložiť zákazníka'
  }).click();

  await expect(
    page.locator('#customer-list')
  ).toContainText('Zatiaľ tu nie sú žiadni zákazníci.');

    await expect(page.locator('#email'))
    .toHaveValue('adam123');
  // Kontrola HTML validácie prvého povinného poľa
  await expect(page.locator('#email'))
  .toHaveJSProperty('validity.typeMismatch', true);

});
