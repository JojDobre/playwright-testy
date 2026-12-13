# Ťahák – Playwright testy pre poistenie.sk

## Čo sa celkovo testuje
1. **Funguje kalkulačka na poistenie.sk?** – vyplní krok 1, v kroku 2 sa musia zobraziť ponuky s cenami (do kroku 3 sa nevstupuje).
2. **Sedia ceny?** – porovnanie s kalkulačkami poisťovní a s porovnávačom netfinancie.sk.
3. **Funguje web na mobiloch a tabletoch?** – Android aj iOS, simulovaná sieť/procesor, dotyk, malé obrazovky, otočenie, klávesnica, systémové nastavenia.
4. **Funguje web v rôznych prehliadačoch na PC?** – Chrome, Firefox, Safari, Edge.

Testuje sa dev web **https://devnove.poistenie.sk/cestovne/**.

---

## Projekty (`playwright.config.js`)
| Projekt | Čo spúšťa | Prehliadač / zariadenie |
|---|---|---|
| `poistenie` | desktopové testy v `poistenie-sk/` (okrem mobilných a prehliadačových) | Chrome |
| `pc-chrome` / `pc-firefox` / `pc-safari` / `pc-edge` | `prehliadace.spec.js` | Chrome / Firefox / Safari (WebKit) / Edge, okno 1920×1080 |
| `mobil-android` / `mobil-ios` | `mobil.spec.js` | Pixel 7 (Chrome) / iPhone 14 (Safari) |
| `tablet-android` / `tablet-ios` | `mobil.spec.js` | Galaxy Tab S9 / iPad 7. gen. |
| `komplex-android` / `komplex-ios` | `komplex-test-mobile.spec.js` | rôzne telefóny podľa variantu |
| `cvicne` | staré cvičné testy v `tests/` | Chrome |

Mobilné aj PC projekty majú slovenský jazyk a časovú zónu Bratislava (mobily aj polohu Bratislava).

---

## Testy (`poistenie-sk/*.spec.js`)

### `kalkulacka-scenare.spec.js` – základný funkčný test kalkulačky
TOP 20 + rozšírené scenáre: vyplní krok 1, počká na ceny všetkých poisťovní (ak sa cieľová nenačíta, raz klikne „Skúsiť znova“), pri športe zapne pripoistenie športov a skontroluje, že sa zobrazila cieľová poisťovňa s cenou. **Ceny nikam neporovnáva.**

### `porovnanie-kalkulacky.spec.js` – poistenie.sk vs. kalkulačka *cieľovej* poisťovne scenára
- **AXA** – dočasne cez **netfinancie.sk** (prepínač `AXA_CEZ_NETFINANCIE = true`)
- **Allianz** – online.allianz.sk
- **Európska** – europska.sk (z cloudu ju blokuje WAF → overuje sa lokálne)

### `porovnanie-vsetky.spec.js` – najširšie porovnanie
Pre každý scenár zoberie **všetky poisťovne**, ktoré sa na poistenie.sk zobrazili a majú online kalkulačku (**Allianz, Európska, Union**), a porovná ceny. Všetko navyše porovná aj s **netfinancie.sk** (rozdiel = zatiaľ len varovanie, môžu mať vlastné zľavy).
- **Union**: porovnávajú sa liečebné náklady pri krytí 250 000 € / 1 000 000 € / skutočné náklady – test na karte poistenie.sk prepne krytie a potom ho vráti. Predvolené 100 000 € Union na webe nemá → „web nemá“. Celoročné Union sa preskakuje (web pýta e-mail a telefón).
- **AXA** – len s netfinancie.
- Keď jedna kalkulačka zlyhá (napr. captcha), test nespadne celý – ostatné sa porovnajú ďalej.

### `prehliadace.spec.js` – TOP 20 na PC v rôznych prehliadačoch
Chrome, Firefox, Safari (WebKit – na Windows najbližšie k Safari) a Edge (použije Edge nainštalovaný vo Windows). Pre každý scenár:
- vyplní krok 1 a **zmeria čas** načítania ponúk (nad 30 s = varovanie),
- skontroluje, že nič nevytŕča do strany,
- každá karta je viditeľná, celá v okne, má cenu a tlačidlo „Poistiť online“,
- do reportu pridá snímku stránky a verziu prehliadača.
Ceny neporovnáva – ide o to, či web funguje rovnako všade.

### `mobil.spec.js` – TOP 20 na mobile a tablete
Nastaví prostredie (telefón: 4G + 4× pomalší procesor; tablet: Wi-Fi + 2×), vyplní krok 1 **dotykom**, skontroluje že nič nevytŕča do strán, načíta ponuky a **zmeria čas**, skontroluje každú kartu (viditeľná, na šírku sa zmestí, cena, celé tlačidlo „Poistiť online“) a priloží snímku. Ceny neporovnáva.

### `komplex-test-mobile.spec.js` – náročnejšie mobilné situácie
Predvolene 5 scenárov (TOP-001, 002, 004, 011, 014), s `KOMPLEX_SCENARE=top20` všetkých 20. Každý v 4 variantoch:

| Variant | Zariadenie | Čo simuluje |
|---|---|---|
| malý telefón | Galaxy S5 (360 px) / iPhone SE (320 px) | 4G + 6× pomalší procesor (starý telefón) |
| otočenie na šírku | Pixel 7 / iPhone 14 na šírku | otočí na výšku a späť, po každom otočení skontroluje karty a ich počet |
| systémové nastavenia | Pixel 7 / iPhone 14 | tmavý režim, obmedzené animácie, písmo 130 % (zapíše, či web tmavý režim podporuje) |
| skutočná klávesnica | Pixel 7 / iPhone 14 | klávesnica zaberie 40 % obrazovky, píše sa po znakoch (80 ms), kontroluje sa, či pole nie je schované pod klávesnicou |

### Staršie testy
- `travel-poistenie.spec.js` – pôvodný test vyplnenia formulára (ponechaný)
- `price-comparison.spec.js` – starší test porovnania s Európskou
- `europska.spec.js` – samostatná kalkulácia na webe Európskej (základ + komplex)

---

## Pomocné súbory (`poistenie-sk/helpers/`)
| Súbor | Čo robí |
|---|---|
| `kalkulacka.js` | ovládanie poistenie.sk: vyplnenie kroku 1, čakanie na ceny, športy, čítanie kariet, sledovanie API a chýb; dotyk (`stlac`, `vpis`), virtuálna klávesnica (`zapniKlavesnicu`), zavretie cookie lišty |
| `mobil.js` | simulácia prostredia (sieť 4G/3G/Wi-Fi, procesor) a spoločné kontroly – pretekanie (hľadá aj v shadow DOM a pseudo-elementoch, napr. tooltipy), karty, meranie času, snímka. Používajú ho mobilné aj PC testy. Premenné `MOBIL_SIET`, `MOBIL_CPU` |
| `allianz.js` | prevod scenára na kalkulačku Allianz a výpočet ceny |
| `axa.js` | kalkulačka AXA (teraz nepoužívaná – AXA ide cez netfinancie) |
| `europska.js` | kalkulačka Európskej (vypĺňa sa 2× – základ a komplex) |
| `union.js` | kalkulačka Union – krajiny cez `ALIASY`, zóny cez zástupnú krajinu, prepínanie krytia na karte poistenie.sk |
| `netfinancie.js` | porovnávač netfinancie.sk, párovanie produktov podľa poisťovne a názvu |

## Dáta (`poistenie-sk/data/`)
- `scenare.js` – **TOP 20** scenárov z Excelu (TOP-001 … TOP-020)
- `scenare-rozsirene.js` – **87** ďalších scenárov (EXT-…), duplicity s TOP 20 vynechané
- Samotný Excel sa do repozitára **nenahráva** (repozitár je verejný).

## Report (`reporters/tabulka-reporter.js`)
Prehľadná HTML tabuľka (`tabulka-report/index.html`) – scenár, poisťovňa, ceny, zhoda, varovania, poznámky; dá sa stiahnuť ako CSV. Stĺpec „Test“ ukazuje zariadenie/prehliadač, napr. „PC – Firefox“, „mobil – Android“, „komplex iOS – malý telefón“. Odkaz vedie aj na podrobný Playwright report.

---

## Príkazy
| Čo | Príkaz |
|---|---|
| desktop testy (UI) | `npm run test:poistenie:ui` |
| porovnanie s cieľovou kalkulačkou | `npm run test:porovnanie:ui` |
| porovnanie so všetkými | `npm run test:vsetky:ui` |
| prehliadače na PC | `npm run test:prehliadace:ui` |
| jeden prehliadač | `npx playwright test --project=pc-firefox` |
| mobily | `npm run test:mobil:ui` |
| tablety | `npm run test:tablet:ui` |
| mobily + tablety | `npm run test:zariadenia` |
| komplex | `npm run test:komplex:ui` |
| jeden variant | `npx playwright test --project=komplex-ios -g "TOP-001.*malý telefón"` |
| komplex všetkých 20 (PowerShell) | `$env:KOMPLEX_SCENARE="top20"; npm run test:komplex` |
| pomalšia sieť (PowerShell) | `$env:MOBIL_SIET="3g"; npm run test:mobil` |
| jeden scenár | `npx playwright test --project=poistenie -g "TOP-005 "` |

Firefox a Safari (WebKit) treba raz nainštalovať: `npx playwright install firefox webkit`. Edge sa neinštaluje – použije sa ten z Windows.

---

## Známe pády (nie sú chybou testov)
- **TOP-017** – Groupama sa na poistenie.sk nezobrazí (padá na PC vo všetkých prehliadačoch, na mobile aj tablete).
- **Komplex – pretekanie do strany**: skryté tooltipy pri výhodách balíčka (`button.calculation-result-benefit::before`) robia stránku na úzkych obrazovkách / pri väčšom písme o 3–24 px širšiu ako obrazovka → dá sa ňou ťahať do strán. Chyba webu.
- **AXA cez netfinancie**: TOP-014 a EXT-071 (poistenie.sk AXA neukáže), EXT-077 (netfinancie nemá REFERENCE), EXT-086 (poistenie.sk drahšie).
- **Rodinný príznak** – poistenie.sk pri ňom neukáže ponuky (chyba webu).
- **Varovania CORS** pri celoročných cestách (produkty 63–65, 136–138) – API vracia chybu, web to ustojí; zapisuje sa ako varovanie.
- **Európska** z cloudu – blokovaná WAF; spúšťať lokálne.
