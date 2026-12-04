const { test, expect } = require('@playwright/test');

test('Otvorenie aplikácie B', async ({ page }) => {
  await page.goto('http://localhost:3001');

  // Vyplnenie formulára
  await page.locator('#given-name').fill('Peter');
  await page.locator('#family-name').fill('Novák');
  await page.locator('#email-address').fill('peter@example.com');
  await page.locator('#telephone').fill('+421900123456');
  await page.locator('#location').fill('Bratislava');
  await page.locator('#contact-state').selectOption('Lead');

  await page.getByRole('button', {
    name: 'Create contact'
  }).click();

  await expect(page.locator('#save-feedback'))
    .toHaveText('Contact created successfully.');

  await expect(page.locator('#contacts'))
    .toContainText('Peter Novák');
    
  await expect(page.locator('#contacts'))
    .toContainText('peter@example.com');

  await expect(page.locator('#contacts'))
    .toContainText('Lead');

});
