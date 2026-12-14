
const { test, expect } = require('@playwright/test');
const fs = require('fs');

test.setTimeout(300000);

// =============================================
// TESTOVACIE ÚDAJE
// =============================================

const data = {
    country: 'Rakúsko',
    departure: '2.12.2026',
    arrival: '8.12.2026',
    euroDeparture: '2026-12-02',
    euroArrival: '2026-12-08',
    people: '1',
    age: '25',
    email: 'sk.retcher1@gmail.com',
    phone: '+421910333222',
    tripPrice: 500
};

// =============================================
// POMOCNÉ FUNKCIE
// =============================================

// Normalizácia názvov produktov
function normalizeName(value) {
    return value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-Z0-9 ]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

// Extrakcia ceny v centoch
function parsePrice(value) {
    const match = String(value).match(/\d+[,.]\d{2}/);

    if (!match) {
        return null;
    }

    return Math.round(
        Number(match[0].replace(',', '.')) * 100
    );
}

// Formátovanie ceny
function formatPrice(cents) {
    return (cents / 100).toFixed(2).replace('.', ',') + ' €';
}

// Identifikácia produktu podľa názvu
function getProductKey(productName) {

    const name = normalizeName(productName);

    // Komplexné poistenie Plus
    if (
        name.includes('KOMPLEXNE CESTOVNE POISTENIE PLUS')
    ) {
        return 'komplexne-plus';
    }

    // Komplexné poistenie Štandard
    if (
        name.includes('KOMPLEXNE CESTOVNE POISTENIE')
    ) {
        return 'komplexne-standard';
    }

    // Ročné poistenie neporovnávame s jednorazovým
    if (
        name.includes('ROCNE')
    ) {
        return null;
    }

    // Liečebné náklady Plus
    if (
        name.includes('LIECEBN') &&
        name.includes('NAKLAD')
    ) {
        return 'liecebne-naklady-plus';
    }

    // Cestovné poistenie Plus
    if (
        name.includes('CESTOVNE POISTENIE PLUS')
    ) {
        return 'cestovne-poistenie-plus';
    }

    return null;
}

// =============================================
// 1. KALKULÁCIA NA POISTENIE.SK
// =============================================

async function calculatePoistenie(page) {

    console.log('\n======================================');
    console.log('KALKULÁCIA – POISTENIE.SK');
    console.log('======================================\n');

    // =====================================
    // 1. OTVORENIE LANDING PAGE
    // =====================================

    await page.goto('https://devnove.poistenie.sk/cestovne/', {
        waitUntil: 'domcontentloaded'
    });

    const startButton = page.locator(
        '[data-element="travel-element"]'
    );

    await expect(startButton).toBeVisible({
        timeout: 15000
    });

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

    await page.locator(
        '[data-test-id="Step1.country"]'
    ).click();

    console.log('3. Dropdown krajiny otvorený.');

    await page.getByText(data.country, {
        exact: true
    }).click();

    console.log('4. Krajina vybratá:', data.country);

    // =====================================
    // 4. ÚČEL CESTY
    // =====================================

    await page.locator(
        '[data-test-id="Step1.purpose.1"]'
    ).click();

    console.log('5. Účel cesty: Turistika, dovolenka.');

    // =====================================
    // 5. TYP POISTENIA
    // =====================================

    await page.locator(
        '[data-test-id="Step1.travelType.1"]'
    ).click();

    console.log('6. Typ poistenia: Jednorazová cesta.');

    // =====================================
    // 6. TERMÍN CESTY
    // =====================================

    await page.locator(
        '[data-test-id="Step1.start"]'
    ).fill(data.departure);

    await page.locator(
        '[data-test-id="Step1.end"]'
    ).fill(data.arrival);

    await page.locator(
        '[data-test-id="Step1.end"]'
    ).press('Tab');

    console.log('7. Termín cesty vyplnený.');

    // =====================================
    // 7. POČET OSÔB
    // =====================================

    await page.locator(
        '[data-test-id="Step1.peopleCount"]'
    ).selectOption(data.people);

    console.log('8. Počet osôb:', data.people);

    // =====================================
    // 8. VEK
    // =====================================

    await page.locator(
        '[data-test-id="Step1.age.0"]'
    ).fill(data.age);

    console.log('9. Vek:', data.age);

    // =====================================
    // 9. KONTAKTNÉ ÚDAJE
    // =====================================

    await page.locator(
        '[data-test-id="Step1.contact.email"]'
    ).fill(data.email);

    await page.locator(
        '[data-test-id="Step1.contact.phone"]'
    ).fill(data.phone);

    console.log('10. Kontaktné údaje vyplnené.');

    // =====================================
    // 10. KONTROLA VYPLNENIA
    // =====================================

    await expect(
        page.locator('[data-test-id="Step1.start"]')
    ).toHaveValue(data.departure);

    await expect(
        page.locator('[data-test-id="Step1.end"]')
    ).toHaveValue(data.arrival);

    await expect(
        page.locator('[data-test-id="Step1.age.0"]')
    ).toHaveValue(data.age);

    await expect(
        page.locator('[data-test-id="Step1.contact.email"]')
    ).toHaveValue(data.email);

    // =====================================
    // 11. VÝPOČET CIEN
    // =====================================

    console.log('11. Odosielam formulár...');

    await page.locator(
        '[data-test-id="Step1.submit"]'
    ).click();

    const step2 = page.locator('app-wizard-step2');

    await expect(step2).toBeVisible({
        timeout: 60000
    });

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

console.log('================================');

    // =====================================
    // 12.1 KONTROLA TLAČIDIEL NA KÚPU
    // =====================================

    for (let i = 0; i < count; i++) {

        const card = cards.nth(i);

        const buyButton = card.locator(
            '.calculation-result-submit'
        );

        await expect(buyButton).toBeVisible();
        await expect(buyButton).toBeEnabled();
    }

    // =====================================
    // 13. VÝPIS PRODUKTOV A CIEN
    // =====================================

    console.log('\n========== VÝSLEDKY POISTENIA ==========');

    const offers = [];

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

        console.log(
            `${i + 1}. ${provider} | ${product} | ${price}`
        );

        // Ukladáme iba produkty Európskej poisťovne
        if (
            normalizeName(provider).includes('EUROPSKA CESTOVNA POISTOVNA') &&
            price !== 'Cena nezistená'
        ) {

            const offer = {
                provider,
                product,
                key: getProductKey(product),
                price: parsePrice(price)
            };

            offers.push(offer);
        }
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

    return offers;
}

// =============================================
// 2. KALKULÁCIA NA EURÓPSKEJ POISŤOVNI
// =============================================

async function calculateEuropska(page, complex = false) {

    const scenarioName = complex
        ? 'Komplexné cestovné poistenie'
        : 'Iba liečebné náklady';

    console.log('\n======================================');
    console.log('KALKULÁCIA – EURÓPSKA');
    console.log(scenarioName);
    console.log('======================================\n');

    // =====================================
    // 1. OTVORENIE KALKULAČKY
    // =====================================

    await page.goto('https://www.europska.sk/online-poistenie', {
        waitUntil: 'domcontentloaded'
    });

    await page.locator(
        '#ecp_obj_destination_selector'
    ).waitFor({
        state: 'attached'
    });

    // =====================================
    // 2. VÝBER DESTINÁCIE
    // =====================================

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

    // =====================================
    // 3. ÚČEL CESTY
    // =====================================

    await page.locator(
        '#obj_form_produkt_oddych'
    ).check();

    // =====================================
    // 4. JEDNORAZOVÉ POISTENIE
    // =====================================

    await page.locator(
        '#obj_form_produkt_trvanie_jednorazova'
    ).check();

    // =====================================
    // 5. TERMÍN CESTY
    // =====================================

    await page.locator(
        '#obj_form_trvanie_jednorazova_od'
    ).fill(data.euroDeparture);

    await page.locator(
        '#obj_form_trvanie_jednorazova_do'
    ).fill(data.euroArrival);

    // =====================================
    // 6. VÝBER POISTNÉHO KRYTIA
    // =====================================

    const coverages = [
        '#obj_form_pokryt_ln',
        '#obj_form_pokryt_storno',
        '#obj_form_pokryt_batozina',
        '#obj_form_pokryt_zodpovednost'
    ];

    if (complex) {

        console.log('Výber všetkých štyroch poistných krytí.');

        for (const selector of coverages) {
            await page.locator(selector).check();
        }

    } else {

        console.log('Výber iba liečebných nákladov.');

        await page.locator(
            '#obj_form_pokryt_ln'
        ).check();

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
    }

    // =====================================
    // 7. PRECHOD NA VÝBER POČTU OSÔB
    // =====================================

    await page.locator(
        '#obj_form_bt_step_2'
    ).click();

    await expect(
        page.locator('#obj_form_step_2')
    ).toBeVisible();

    // =====================================
    // 8. POČET OSÔB
    // =====================================

    await page.locator(
        '#obj_form_pocet_dospelych'
    ).selectOption('1');

    await page.locator(
        '#obj_form_pocet_deti'
    ).selectOption('0');

    await page.locator(
        '#obj_form_pocet_seniorov'
    ).selectOption('0');

    // =====================================
    // 9. CENA ZÁJAZDU
    // =====================================

    if (complex) {

        const tripPrice = page.locator(
            '#obj_form_cena_zajazdu'
        );

        await expect(tripPrice).toBeVisible();

        await tripPrice.fill(String(data.tripPrice));
        await tripPrice.dispatchEvent('change');

        console.log('Cena zájazdu:', data.tripPrice, '€');
    }

    // =====================================
    // 10. VYHĽADANIE POISTNÝCH PRODUKTOV
    // =====================================

    await page.locator(
        '#obj_form_bt_step_3'
    ).click();

    const productsContainer = page.locator(
        '#obj_form_ponukane_produkty'
    );

    await expect(productsContainer).toBeVisible();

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

    // =====================================
    // 11. VÝPIS VÝSLEDKOV
    // =====================================

    const resultsText = await productsContainer.innerText();

    console.log('\n========== VÝSLEDKY EURÓPSKEJ ==========\n');

    console.log(resultsText);

    // =====================================
    // 12. EXTRAKCIA PRODUKTOV A CIEN
    // =====================================

    const expectedProducts = complex
        ? [
            'Komplexné cestovné poistenie Plus',
            'Komplexné cestovné poistenie Štandard'
        ]
        : [
            'Cestovné poistenie Plus',
            'Liečebné náklady Plus'
        ];

    const priceMatches = [
        ...resultsText.matchAll(/\d+[,.]\d{2}\s*€/g)
    ];

    const positionedProducts = expectedProducts
        .map(product => ({
            product,
            position: resultsText.indexOf(product)
        }))
        .sort((a, b) => a.position - b.position);

    // Kontrola, či sa našli všetky očakávané produkty
    for (const product of positionedProducts) {

        expect(
            product.position,
            `Produkt ${product.product} sa nenašiel vo výsledkoch Európskej`
        ).toBeGreaterThanOrEqual(0);
    }

    expect(priceMatches.length).toBe(expectedProducts.length);

    const offers = positionedProducts.map((item, index) => {

        const price = parsePrice(priceMatches[index][0]);

        return {
            provider: 'EURÓPSKA CESTOVNÁ POISŤOVŇA',
            product: item.product,
            key: getProductKey(item.product),
            price
        };
    });

    console.log('\n========== ZISTENÉ PRODUKTY ==========');

    for (const offer of offers) {

        console.log(
            `${offer.product} | ${formatPrice(offer.price)}`
        );
    }

    console.log('\nPočet nájdených cien:', offers.length);

    console.log('========================================\n');

    return offers;
}

// =============================================
// 3. POROVNANIE PRODUKTOV A CIEN
// =============================================

function compareOffers(poistenieOffers, europskaOffers) {

    const comparison = [];

    for (const euroOffer of europskaOffers) {

        const poistenieOffer = poistenieOffers.find(
            offer => offer.key === euroOffer.key
        );

        if (!poistenieOffer) {

            comparison.push({
                product: euroOffer.product,
                europska: euroOffer.price,
                poistenie: null,
                difference: null,
                status: 'PRODUKT NENÁJDENÝ'
            });

            continue;
        }

        const difference = euroOffer.price - poistenieOffer.price;

        comparison.push({
            product: euroOffer.product,
            europska: euroOffer.price,
            poistenie: poistenieOffer.price,
            difference,
            status: difference === 0
                ? 'ZHODA'
                : 'ROZDIEL'
        });
    }

    return comparison;
}

// =============================================
// 4. HLAVNÝ TEST
// =============================================

test('Porovnanie cien – Poistenie.sk vs Európska', async ({ page }) => {

    // =====================================
    // A. POISTENIE.SK
    // =====================================

    const poistenieOffers = await calculatePoistenie(page);

    // =====================================
    // B. EURÓPSKA – LIEČEBNÉ NÁKLADY
    // =====================================

    const europskaBasic = await calculateEuropska(
        page,
        false
    );

    // =====================================
    // C. EURÓPSKA – KOMPLEXNÉ POISTENIE
    // =====================================

    const europskaComplex = await calculateEuropska(
        page,
        true
    );

    // =====================================
    // D. POROVNANIE CIEN
    // =====================================

    const basicComparison = compareOffers(
        poistenieOffers,
        europskaBasic
    );

    const complexComparison = compareOffers(
        poistenieOffers,
        europskaComplex
    );

    const allComparisons = [
        ...basicComparison,
        ...complexComparison
    ];

    // =====================================
    // E. FINÁLNY VÝPIS
    // =====================================

    console.log('\n\n');

    console.log('==============================================');
    console.log('          FINÁLNE POROVNANIE CIEN');
    console.log('==============================================');

    for (const result of allComparisons) {

        console.log(`\nProdukt: ${result.product}`);

        console.log(
            'Poistenie.sk:',
            result.poistenie === null
                ? 'NENAŠLO SA'
                : formatPrice(result.poistenie)
        );

        console.log(
            'Európska:',
            formatPrice(result.europska)
        );

        console.log(
            'Rozdiel:',
            result.difference === null
                ? 'NEDÁ SA POROVNAŤ'
                : formatPrice(Math.abs(result.difference))
        );

        console.log('Stav:', result.status);
    }

    console.log('\n==============================================');

    const matchingCount = allComparisons.filter(
        result => result.status === 'ZHODA'
    ).length;

    console.log(
        `Presná zhoda: ${matchingCount}/${allComparisons.length}`
    );

    // =====================================
    // F. ULOŽENIE VÝSLEDKOV DO JSON
    // =====================================

    const report = {
        date: new Date().toISOString(),

        parameters: data,

        poistenieSk: poistenieOffers,

        europska: {
            basic: europskaBasic,
            complex: europskaComplex
        },

        comparison: {
            basic: basicComparison,
            complex: complexComparison,
            matchingCount,
            totalCompared: allComparisons.length
        }
    };

    fs.mkdirSync('test-results', {
        recursive: true
    });

    fs.writeFileSync(
        'test-results/price-comparison.json',
        JSON.stringify(report, null, 2),
        'utf-8'
    );

    console.log(
        '\nVýsledky uložené do test-results/price-comparison.json'
    );

    // =====================================
    // G. ASSERTIONS
    // =====================================

    expect(
        poistenieOffers.filter(offer => offer.key !== null).length
    ).toBe(4);

    expect(
        allComparisons.filter(
            result => result.status === 'PRODUKT NENÁJDENÝ'
        ),
        'Niektoré produkty Európskej sa nenašli na Poistenie.sk'
    ).toHaveLength(0);

    expect(
        allComparisons.filter(
            result => result.status === 'ROZDIEL'
        ),
        'Ceny produktov medzi kalkulačkami sa nezhodujú'
    ).toHaveLength(0);

    expect(allComparisons).toHaveLength(4);
});
