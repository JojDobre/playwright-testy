const { test, expect } = require('@playwright/test');

test('Vytvorenie nového zákazníka', async ({ page }) => {

  // Otvorenie aplikácie
  await page.goto('http://localhost:3000');

  // Vyplnenie formulára
  await page.locator('#firstName').fill('Peter');
  await page.locator('#lastName').fill('Novák');
  await page.locator('#email').fill('peter@example.com');
  await page.locator('#phone').fill('+421900123456');
  await page.locator('#city').fill('Bratislava');

  // Výber stavu zákazníka
  await page.locator('#status').selectOption('Aktívny');

  // Odoslanie formulára
  await page.getByRole('button', {
    name: 'Uložiť zákazníka'
  }).click();

  // Kontrola úspešného uloženia
  await expect(page.locator('#form-message'))
    .toHaveText('Zákazník bol úspešne uložený.');

  // Kontrola zákazníka v tabuľke
  await expect(page.locator('#customer-list'))
    .toContainText('Peter Novák');

  await expect(page.locator('#customer-list'))
    .toContainText('peter@example.com');

});
