
const { test, expect } = require('@playwright/test');

test('Otvorenie aplikácie A', async ({ page }) => {
  await page.goto('http://localhost:3000');
  
  await expect(page).toHaveTitle('CRM A | Správa zákazníkov');

  await expect(
    page.getByRole('heading', { name: 'Správa zákazníkov' })
  ).toBeVisible();

  await expect(
    page.locator('#customer-form')
  ).toBeVisible();

    await expect(
    page.getByRole('button', { name: 'Uložiť zákazníka' })
    ).toBeVisible();

    await expect(
  page.locator('#customer-list')
).toContainText('Zatiaľ tu nie sú žiadni zákazníci.');

});
