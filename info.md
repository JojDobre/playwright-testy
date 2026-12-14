# Ťahák – Playwright testy pre poistenie.sk

## Čo sa celkovo testuje
1. **Funguje kalkulačka na poistenie.sk?** – vyplní krok 1, v kroku 2 sa musia zobraziť ponuky s cenami (do kroku 3 vstupuje len validácia kroku 3, nič neodošle).
2. **Sedia ceny?** – porovnanie s kalkulačkami poisťovní a s porovnávačom netfinancie.sk.
3. **Funguje web na mobiloch a tabletoch?** – Android aj iOS, simulovaná sieť/procesor, dotyk, malé obrazovky, otočenie, klávesnica, systémové nastavenia.
4. **Funguje web v rôznych prehliadačoch na PC?** – Chrome, Firefox, Safari, Edge.
5. **Odmietne formulár zlé údaje?** – validácia kroku 1 (vek, dátumy, osoby, kontakt) a kroku 3 (údaje poistníka a poisteného).

Testuje sa dev web **https://devnove.poistenie.sk/cestovne/**.

---

## Projekty (`playwright.config.js`)
| Projekt | Čo spúšťa | Prehliadač / zariadenie |
|---|---|---|
| `poistenie` | desktopové testy v `poistenie-sk/` (okrem mobilných a prehliadačových), vrátane validácie | Chrome |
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

### `validacia.spec.js` – validácia formulára v kroku 1
31 testov, beží rýchlo (~1 min), ceny nenačítava:
- **zlé údaje → ostane v kroku 1** a pri *správnom* poli je *správna* hláška: prázdny vek, vek pod 18 / nad 99, písmená vo veku, prázdny/neexistujúci/textový dátum, odchod včera (aj celoročné), príchod pred odchodom, 3 osoby s chýbajúcim vekom, „Výber krajiny“ bez krajiny
- **hraničné platné údaje → prejdú do kroku 2**: vek 18 a 99, dospelý + bábätko (0), 8 osôb, odchod dnes, jednodňová cesta, celoročné od dnes
- **správanie**: oprava chyby skryje hlášku, do veku sa nedajú písať písmená, počet osôb = počet políčok pre vek, celoročné skryje „Príchod“, platný e-mail/telefón bez hlášky (kontakt sa **neodosiela**)
- **známe chyby** (`ZNAME_CHYBY` v súbore, označené `test.fail`): neplatný e-mail / telefón ukáže hlášku, ale formulár aj tak pustí do kroku 2; odchod o 2 roky a cesta na 400 dní – krok 1 ich prijme a krok 2 ukáže len všeobecné „Niektoré ponuky sa nepodarilo načítať“.

**Ako fungujú známe chyby:** v reporte sú **oranžové „Známa chyba“** (nie červené). Keď vývojári chybu opravia, test bude **červený „Opravené?“** → over to a riadok zo `ZNAME_CHYBY` vymaž. Červená tak znamená vždy niečo nové.

### `validacia-krok3.spec.js` – validácia kroku 3 („Doplňujúce údaje“)
9 testov (~1 min). Každý prejde krok 1 (1 osoba, 30 rokov) → krok 2 (prvá ponuka) → krok 3.
**Bezpečnosť:** platné údaje sa len vpíšu a skontrolujú, formulár sa s nimi **nikdy neodošle** (žiadny návrh zmluvy ani platba). Údaje sú vymyslené (`test@example.com`, „Testovací“, vygenerované rodné čísla).
- **prázdny formulár** → hláška pri každom povinnom poli (e-mail, meno, priezvisko, RČ, telefón, PSČ, ulica, číslo domu, údaje poisteného), ostane v kroku 3
- **zlé formáty** → e-mail s medzerou / bez @, meno s číslicou, priezvisko s apostrofom („Text obsahuje nepovolené znaky.“), telefón (písmená, krátky, dlhý), PSČ (3 číslice, písmená), číslo domu „abc“
- **rodné číslo** → zlý tvar, zlá kontrolná číslica (deliteľnosť 11), neexistujúci mesiac
- **RČ poisteného vs. vek z kroku 1** (presne na deň): 30. narodeniny dnes = OK, až zajtra = chyba, 31 rokov = chyba; ženské RČ (mesiac + 50) a RČ s lomkou = OK
- **platné údaje bez hlášky**: „Anna-Mária“, telefón s medzerami aj bez, PSČ „811 01“ → 81101 a ponúkne mesto Bratislava, číslo domu „12/A“, krajiny SK a CZ
- **„Nastaviť zhodné s poistníkom“** prenesie meno, priezvisko a RČ, zamkne polia a prenáša aj ďalšie zmeny
- **právnická osoba** → IČO a obchodné meno povinné, zlé IČO = hláška, platné IČO doplní obchodné meno z registra
- **známe chyby**: RČ poistníka, ktorý má 16 rokov, prejde bez hlášky (*over, či poistník musí byť plnoletý*); RČ s dátumom narodenia v budúcnosti prejde bez hlášky.

Rodné čísla sa generujú podľa dnešného dátumu, takže test funguje každý deň.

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
Prehľadná HTML tabuľka (`tabulka-report/index.html`) – scenár, poisťovňa, ceny, zhoda, varovania, poznámky; výsledky zelená / červená / oranžová (známa chyba); dá sa stiahnuť ako CSV. Stĺpec „Test“ ukazuje zariadenie/prehliadač, napr. „PC – Firefox“, „mobil – Android“, „komplex iOS – malý telefón“. Odkaz vedie aj na podrobný Playwright report.

---

## Všetky testy v jednom UI
```
npm run ui
```
Otvorí Playwright UI so **všetkými** testami (desktop, porovnania, validácia, PC prehliadače, mobily, tablety, komplex – spolu 544). Cvičné testy tam nie sú.

- Vľavo hore klikni na šípku pri **Filter** → zobrazí sa **Projects**. Na začiatku je zaškrtnutý len `poistenie` – zaškrtni, ktoré chceš vidieť (`pc-firefox`, `mobil-ios`…). UI si výber zapamätá.
- Rovnaký test sa v strome objaví toľkokrát, koľko projektov je zaškrtnutých (napr. TOP-001 pre Chrome, Firefox, iPhone…).
- Do poľa **Filter** môžeš písať text, napr. `TOP-001` alebo `malý telefón`.
- ▶ pri súbore / skupine / teste ho spustí; 👁 (watch) ho spustí znova pri každej zmene súboru.
- Spustiť všetko naraz trvá dlho (desiatky minút) – radšej po skupinách.

## Príkazy
| Čo | Príkaz |
|---|---|
| desktop testy (UI) | `npm run test:poistenie:ui` |
| porovnanie s cieľovou kalkulačkou | `npm run test:porovnanie:ui` |
| porovnanie so všetkými | `npm run test:vsetky:ui` |
| validácia formulára (krok 1 aj 3) | `npm run test:validacia:ui` |
| len krok 3 | `npx playwright test --project=poistenie validacia-krok3` |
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

## Automatické testy na GitHube
Súbor `.github/workflows/testy.yml`. Beží na serveroch GitHubu (Linux, bez okna prehliadača).

- **Každú noc** (~2:17 / 3:17 v Bratislave) sa spustí **validácia + TOP 20**.
- **Ručne**: na GitHube záložka **Actions** → vľavo **Testy poistenie.sk** → vpravo **Run workflow** → vyber sadu (`nocne`, `validacia`, `top20`, `prehliadace`, `zariadenia`, `komplex`) → **Run workflow**.
- **Výsledok**: klikni na beh → dole **Artifacts** → `tabulka-report-…` (zip) → rozbaľ → `tabulka-report/index.html`.
- Zlyhaný beh = červený krížik a GitHub pošle e-mail (nastavenie: profil → Settings → Notifications → Actions).
- Na GitHube sa padnutý test raz zopakuje (`retries`), lokálne nie.
- **Európska** a weby poisťovní (porovnania) môžu GitHub blokovať rovnako ako cloud → porovnania cien spúšťaj lokálne.
- Repozitár je **verejný** → výsledky behov a reporty môže vidieť ktokoľvek. Nedávaj do testov heslá ani interné údaje.
- Nočný beh vypneš: Actions → Testy poistenie.sk → `···` → **Disable workflow**.

## Známe pády (nie sú chybou testov)
- **TOP-017** – Groupama sa na poistenie.sk nezobrazí (padá na PC vo všetkých prehliadačoch, na mobile aj tablete).
- **Komplex – pretekanie do strany**: skryté tooltipy pri výhodách balíčka (`button.calculation-result-benefit::before`) robia stránku na úzkych obrazovkách / pri väčšom písme o 3–24 px širšiu ako obrazovka → dá sa ňou ťahať do strán. Chyba webu.
- **AXA cez netfinancie**: TOP-014 a EXT-071 (poistenie.sk AXA neukáže), EXT-077 (netfinancie nemá REFERENCE), EXT-086 (poistenie.sk drahšie).
- **Validácia krok 1** – 4 známe chyby (oranžové): neplatný e-mail/telefón prejde ďalej, odchod o 2 roky a cesta 400 dní skončia všeobecnou chybou.
- **Validácia krok 3** – 2 známe chyby (oranžové): poistník 16 rokov a RČ s dátumom narodenia v budúcnosti prejdú bez hlášky.
- **Rodinný príznak** – poistenie.sk pri ňom neukáže ponuky (chyba webu).
- **Varovania CORS** pri celoročných cestách (produkty 63–65, 136–138) – API vracia chybu, web to ustojí; zapisuje sa ako varovanie.
- **Európska** z cloudu – blokovaná WAF; spúšťať lokálne.
