
const { test, expect } = require('@playwright/test');

test('Európska – kalkulácia cestovného poistenia', async ({ page }) => {
    test.setTimeout(90000);

    // --------------------------------------------------
    // 1. Otvorenie kalkulačky
    // --------------------------------------------------

    await page.goto('https://www.europska.sk/online-poistenie', {
        waitUntil: 'domcontentloaded'
    });

    await page.locator('#ecp_obj_destination_selector').waitFor({
        state: 'attached'
    });

    // --------------------------------------------------
    // 2. Výber destinácie – Rakúsko
    // --------------------------------------------------

    await page.locator(
        '#select2-ecp_obj_destination_selector-container'
    ).click();

const austriaOption = page.locator(
    '#select2-ecp_obj_destination_selector-results'
).getByRole('option', {
    name: 'RAKÚSKO',
    exact: true
});

await expect(austriaOption.first()).toBeVisible();
await austriaOption.first().click();

    await expect(
        page.locator('#select2-ecp_obj_destination_selector-container')
    ).toContainText('RAKÚSKO');

    // Počkať na načítanie možností po výbere krajiny
    await expect(
        page.locator('#obj_form_produkt_oddych')
    ).toBeVisible();

    // --------------------------------------------------
    // 3. Typ cesty – Cesta za oddychom
    // --------------------------------------------------

    await page.locator('#obj_form_produkt_oddych').check();

    // --------------------------------------------------
    // 4. Jednorazové poistenie
    // --------------------------------------------------

    await page.locator(
        '#obj_form_produkt_trvanie_jednorazova'
    ).check();

    // --------------------------------------------------
    // 5. Nastavenie termínu
    // --------------------------------------------------

    await page.locator(
        '#obj_form_trvanie_jednorazova_od'
    ).fill('2026-12-02');

    await page.locator(
        '#obj_form_trvanie_jednorazova_do'
    ).fill('2026-12-08');

    // --------------------------------------------------
    // 6. Výber poistného krytia
    // --------------------------------------------------

    // Iba liečebné náklady
    await page.locator('#obj_form_pokryt_ln').check();

    // Ostatné krytia nechávame vypnuté
    const optionalCoverages = [
        '#obj_form_pokryt_storno',
        '#obj_form_pokryt_batozina',
        '#obj_form_pokryt_zodpovednost',
        '#obj_form_extrem_k'
    ];

    for (const selector of optionalCoverages) {
        const checkbox = page.locator(selector);

        if (await checkbox.count()) {
            if (await checkbox.isChecked()) {
                await checkbox.uncheck();
            }
        }
    }

    // --------------------------------------------------
    // 7. Prechod na výber počtu osôb
    // --------------------------------------------------

    await page.locator('#obj_form_bt_step_2').click();

    await expect(
        page.locator('#obj_form_step_2')
    ).toBeVisible();

    // --------------------------------------------------
    // 8. Počet osôb
    // --------------------------------------------------

    await page.locator('#obj_form_pocet_dospelych').selectOption('1');
    await page.locator('#obj_form_pocet_deti').selectOption('0');
    await page.locator('#obj_form_pocet_seniorov').selectOption('0');

    // --------------------------------------------------
    // 9. Vyhľadanie poistných produktov
    // --------------------------------------------------

    await page.locator('#obj_form_bt_step_3').click();

    const productsContainer = page.locator(
        '#obj_form_ponukane_produkty'
    );

    await expect(productsContainer).toBeVisible();

    // Počkať na dokončenie kalkulácie
    await page.waitForFunction(() => {
        const container = document.querySelector(
            '#obj_form_ponukane_produkty'
        );

        if (!container) return false;

        const text = container.innerText || '';

        return (
            text.trim().length > 0 &&
            !text.includes('Vyhľadávajú sa vhodné produkty')
        );
    }, null, {
        timeout: 60000
    });

    // --------------------------------------------------
    // 10. Výpis výsledkov
    // --------------------------------------------------

    const resultsText = await productsContainer.innerText();

    console.log('\n======================================');
    console.log('EURÓPSKA – VÝSLEDKY KALKULÁCIE');
    console.log('======================================\n');

    console.log(resultsText);

    // --------------------------------------------------
    // 11. Extrakcia cien
    // --------------------------------------------------

    const prices = resultsText.match(/\d+[,.]\d{2}\s*€/g) || [];

    console.log('\n--------------------------------------');
    console.log('ZISTENÉ CENY');
    console.log('--------------------------------------');

    for (const price of prices) {
        console.log(price);
    }

    expect(prices.length).toBeGreaterThan(0);

    console.log('\n======================================\n');

    // Uloženie výsledkov do JSON súboru
    const fs = require('fs');

    fs.writeFileSync(
        'europska-results.json',
        JSON.stringify({
            dateFrom: '2026-12-02',
            dateTo: '2026-12-08',
            destination: 'Rakúsko',
            tripType: 'Jednorazové',
            purpose: 'Cesta za oddychom',
            persons: 1,
            coverage: ['Liečebné náklady'],
            resultsText,
            prices
        }, null, 2),
        'utf-8'
    );

    console.log('Výsledky uložené do europska-results.json');
});




test('Európska – komplexné cestovné poistenie', async ({ page }) => {
    test.setTimeout(90000);

    // --------------------------------------------------
    // 1. Otvorenie kalkulačky
    // --------------------------------------------------

    await page.goto('https://www.europska.sk/online-poistenie', {
        waitUntil: 'domcontentloaded'
    });

    await page.locator('#ecp_obj_destination_selector').waitFor({
        state: 'attached'
    });

    // --------------------------------------------------
    // 2. Výber destinácie – Rakúsko
    // --------------------------------------------------

    await page.locator(
        '#select2-ecp_obj_destination_selector-container'
    ).click();

    const austriaOption = page.locator(
        '#select2-ecp_obj_destination_selector-results'
    ).getByRole('option', {
        name: 'RAKÚSKO',
        exact: true
    });

    await expect(austriaOption.first()).toBeVisible();
    await austriaOption.first().click();

    await expect(
        page.locator('#select2-ecp_obj_destination_selector-container')
    ).toContainText('RAKÚSKO');

    // --------------------------------------------------
    // 3. Typ cesty
    // --------------------------------------------------

    await page.locator('#obj_form_produkt_oddych').check();

    // --------------------------------------------------
    // 4. Jednorazové poistenie
    // --------------------------------------------------

    await page.locator(
        '#obj_form_produkt_trvanie_jednorazova'
    ).check();

    // --------------------------------------------------
    // 5. Termín cesty
    // --------------------------------------------------

    await page.locator(
        '#obj_form_trvanie_jednorazova_od'
    ).fill('2026-12-02');

    await page.locator(
        '#obj_form_trvanie_jednorazova_do'
    ).fill('2026-12-08');

    // --------------------------------------------------
    // 6. Výber všetkých poistných krytí
    // --------------------------------------------------

    const coverages = [
        '#obj_form_pokryt_ln',
        '#obj_form_pokryt_storno',
        '#obj_form_pokryt_batozina',
        '#obj_form_pokryt_zodpovednost'
    ];

    for (const selector of coverages) {
        await page.locator(selector).check();
    }

    // --------------------------------------------------
    // 7. Prechod na výber počtu osôb
    // --------------------------------------------------

    await page.locator('#obj_form_bt_step_2').click();

    await expect(
        page.locator('#obj_form_step_2')
    ).toBeVisible();

    // --------------------------------------------------
    // 8. Počet osôb
    // --------------------------------------------------

    await page.locator('#obj_form_pocet_dospelych').selectOption('1');
    await page.locator('#obj_form_pocet_deti').selectOption('0');
    await page.locator('#obj_form_pocet_seniorov').selectOption('0');

    // --------------------------------------------------
    // 9. Cena zájazdu – 500 €
    // --------------------------------------------------

    const tripPrice = page.locator('#obj_form_cena_zajazdu');

    await expect(tripPrice).toBeVisible();
    await tripPrice.fill('500');
    await tripPrice.dispatchEvent('change');

    // --------------------------------------------------
    // 10. Vyhľadanie poistných produktov
    // --------------------------------------------------

    await page.locator('#obj_form_bt_step_3').click();

    const productsContainer = page.locator(
        '#obj_form_ponukane_produkty'
    );

    await expect(productsContainer).toBeVisible();

    // Počkať na dokončenie kalkulácie
    await page.waitForFunction(() => {
        const container = document.querySelector(
            '#obj_form_ponukane_produkty'
        );

        if (!container) return false;

        const text = container.innerText || '';

        return (
            text.trim().length > 0 &&
            !text.includes('Vyhľadávajú sa vhodné produkty')
        );
    }, null, {
        timeout: 60000
    });

    // --------------------------------------------------
    // 11. Výpis produktov
    // --------------------------------------------------

    const resultsText = await productsContainer.innerText();

    console.log('\n======================================');
    console.log('EURÓPSKA – KOMPLEXNÉ POISTENIE');
    console.log('======================================\n');

    console.log(resultsText);

    // --------------------------------------------------
    // 12. Extrakcia cien
    // --------------------------------------------------

    const prices = resultsText.match(/\d+[,.]\d{2}\s*€/g) || [];

    console.log('\n--------------------------------------');
    console.log('ZISTENÉ CENY');
    console.log('--------------------------------------');

    for (const price of prices) {
        console.log(price);
    }

    // --------------------------------------------------
    // 13. Kontrola počtu produktov
    // --------------------------------------------------

    console.log('\nPočet nájdených cien:', prices.length);

    expect(prices.length).toBe(2);

    // --------------------------------------------------
    // 14. Uloženie výsledkov
    // --------------------------------------------------

    const fs = require('fs');

    fs.writeFileSync(
        'europska-komplex-results.json',
        JSON.stringify({
            dateFrom: '2026-12-02',
            dateTo: '2026-12-08',
            destination: 'Rakúsko',
            tripType: 'Jednorazové',
            purpose: 'Cesta za oddychom',
            persons: 1,
            tripPrice: 500,
            coverage: [
                'Liečebné náklady',
                'Storno zájazdu',
                'Batožina',
                'Zodpovednosť'
            ],
            resultsText,
            prices
        }, null, 2),
        'utf-8'
    );

    console.log('\nVýsledky uložené do europska-komplex-results.json');
});
