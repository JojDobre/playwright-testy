const { test, expect } = require('@playwright/test');

test('Vytvorenie nového zákazníka', async ({ page }) => {

  // Otvorenie aplikácie
  await page.goto('http://localhost:3000');

  // Vyplnenie formulára
  await page.locator('#firstName').fill('Adam');
  await page.locator('#lastName').fill('Ren');
  await page.locator('#email').fill('adam@test.sk');
  await page.locator('#phone').fill('+421900123456');
  await page.locator('#city').fill('Strokovce');

  // Výber stavu zákazníka
  await page.locator('#status').selectOption('Potenciálny');

  // Odoslanie formulára
  await page.getByRole('button', {
    name: 'Uložiť zákazníka'
  }).click();

  // Kontrola úspešného uloženia
  await expect(page.locator('#form-message'))
    .toHaveText('Zákazník bol úspešne uložený.');

  // Kontrola zákazníka v tabuľke
  await expect(page.locator('#customer-list'))
    .toContainText('Adam Ren');

  await expect(page.locator('#customer-list'))
    .toContainText('adam@test.sk');

  await expect(page.locator('#city'))
    .toHaveText('Strokovce');

});
