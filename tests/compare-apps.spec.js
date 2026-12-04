
const { test, expect } = require('@playwright/test');

test('Porovnanie údajov medzi aplikáciami', async ({ browser }) => {

  // Vytvorenie dvoch stránok
  const pageA = await browser.newPage();
  const pageB = await browser.newPage();

  // Otvorenie oboch aplikácií
  await pageA.goto('http://localhost:3000');
  await pageB.goto('http://localhost:3001');

  // vypĺňať formuláre
  await pageB.locator('#given-name').fill('Peter');
  await pageB.locator('#family-name').fill('Novák');
  await pageB.locator('#email-address').fill('peter@example.com');
  await pageB.locator('#telephone').fill('+421900123456');
  await pageB.locator('#location').fill('Bratislava');
  await pageB.locator('#contact-state').selectOption('Lead');

  await pageA.locator('#firstName').fill('Peter');
  await pageA.locator('#lastName').fill('Novák');
  await pageA.locator('#email').fill('peter@example.com');
  await pageA.locator('#phone').fill('+421900123456');
  await pageA.locator('#city').fill('Bratislava');
  await pageA.locator('#status').selectOption('Potenciálny');

  await pageA.getByRole('button', {
    name: 'Uložiť zákazníka'
  }).click();

  await pageB.getByRole('button', {
    name: 'Create contact'
  }).click();

  await expect(pageA.locator('#form-message'))
    .toHaveText('Zákazník bol úspešne uložený.');

  await expect(pageB.locator('#save-feedback'))
    .toHaveText('Contact created successfully.');

  // porovnávať údaje
  const nameA = await pageA.locator('#customer-list td').first().innerText();
  const nameB = await pageB.locator('#contacts td').first().innerText();
  expect(nameA).toBe(nameB);
});
