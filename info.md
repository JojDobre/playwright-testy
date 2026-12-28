# Ťahák – Playwright testy pre poistenie.sk

## Čo sa celkovo testuje
1. **Funguje kalkulačka na poistenie.sk?** – vyplní krok 1, v kroku 2 sa musia zobraziť ponuky s cenami (do kroku 3 vstupuje len validácia kroku 3, nič neodošle).
2. **Sedia ceny?** – porovnanie s kalkulačkami poisťovní a s porovnávačom netfinancie.sk.
3. **Funguje web na mobiloch a tabletoch?** – Android aj iOS, simulovaná sieť/procesor, dotyk, malé obrazovky, otočenie, klávesnica, systémové nastavenia.
4. **Funguje web v rôznych prehliadačoch na PC?** – Chrome, Firefox, Safari, Edge.
5. **Odmietne formulár zlé údaje?** – validácia kroku 1 (vek, dátumy, osoby, kontakt) a kroku 3 (údaje poistníka a poisteného).

Testuje sa dev web **https://devnove.poistenie.sk/cestovne/**.

---

## Štruktúra a projekty
Všetky testy poistenie.sk sú v **jednom projekte `poistenie`** – v UI (`npm run ui`) ich vidno všetky naraz. Zariadenie a prehliadač si nastaví každý súbor sám.

```
poistenie-sk/
  kalkulacka-scenare.spec.js      funkčný test kalkulácie (krok 1 → krok 2)
  ziskanie-cien/                  ceny z webov poisťovní → JSON; ziskanie-cien-vsetky (všetky naraz), -allianz, -europska, -union, -axa
  porovnanie-kalkulacky.spec.js   cena cieľovej poisťovne vs. JSON
  porovnanie-vsetky.spec.js       všetky poisťovne a ceny vs. JSON
  validacia.spec.js               validácia formulára – krok 1 aj krok 3
  pc/        pc-chrome, pc-firefox, pc-safari, pc-edge          (TOP 20 na PC)
  mobil/     mobil-telefon-android / -ios, mobil-tablet-android / -ios  (TOP 20)
  komplex/   komplex-android, komplex-ios                       (KomplexTestMobile)
  old/       europska, travel-poistenie, price-comparison  (mimo UI, projekt „old“)
  helpers/   pomocné funkcie (sady.js = logika pc/, mobil/, komplex/)
  data/      scenáre
```

| Projekt | Čo obsahuje |
|---|---|
| `poistenie` | všetko vyššie okrem `old/` |
| `old` | pôvodné testy v `poistenie-sk/old/` (spúšťajú sa len cez `npm run test:old`) |
| `cvicne` | cvičné testy v `tests/` |

Mobily, tablety a PC majú slovenský jazyk a časovú zónu Bratislava (mobily aj polohu Bratislava).

---

## Testy

### `kalkulacka-scenare.spec.js` – základný funkčný test kalkulačky
TOP 20 + rozšírené scenáre: vyplní krok 1, počká na ceny všetkých poisťovní a overí ich voči odpovedi API (ak sa niektorá nenačíta, raz klikne „Skúsiť znova“), pri športe zapne na kartách rizikový šport a skontroluje, že sa zobrazila cieľová poisťovňa s cenou. Ceny **nevolá** na weby poisťovní – porovná ich s **cenníkom** (`ceny-poistovni/`, pozri nižšie).

### `ziskanie-cien/` – ceny z webov poisťovní do JSON
**Jediné testy, ktoré volajú weby poisťovní** (poistenie.sk sa tu neotvára). Ceny uložia do `ceny-poistovni/<ID>.json`.

**`ziskanie-cien-vsetky` = hlavný test.** Jeden test = jeden scenár a prejde za sebou **Union → Allianz → netfinancie.sk → Európska**. Z netfinancie sa berie cena AXA, ostatné ponuky sa uložia len pre informáciu. Zlyhanie jednej poisťovne nezastaví ostatné.
```
npx playwright test --project=poistenie ziskanie-cien-vsetky -g "EXT-026 "
```
Všetky scenáre: `npm run ceny` (UI: `npm run ceny:ui`), len TOP 20: `npx playwright test --project=poistenie ziskanie-cien-vsetky -g "TOP-"`.

Pri každej poisťovni je v reporte (aj v JSON v časti `stav`) výsledok a dôvod:
| Stav | Čo znamená | Test |
|---|---|---|
| cena nájdená | cena je v JSON | prejde |
| neponúka | poisťovňa toto zadanie neponúka (napr. celoročné pre seniorov); stará cena sa z JSON zmaže | prejde, varovanie |
| chýba nastavenie | celoročné Union bez kontaktu v `.env` | prejde, varovanie |
| CHYBA | web poisťovne zlyhal; v JSON ostane stará cena | **spadne**, s dôvodom a snímkou |

**Len jedna poisťovňa** – vlastný súbor pre každú:

| Súbor | Odkiaľ | Jednorazové | Celoročné |
|---|---|---|---|
| `ziskanie-cien-allianz` | online.allianz.sk | áno | áno (nie seniori 71+) |
| `ziskanie-cien-europska` | europska.sk (z cloudu blokovaná, captchu riešiš ručne) | áno | áno (nie seniori 70+) |
| `ziskanie-cien-union` | union.sk | áno | áno – 1 osoba alebo rodina od 3 osôb do 69 r., **treba kontakt v `.env`** |
| `ziskanie-cien-axa` | netfinancie.sk (web AXA má iné zľavy) | áno | áno |

Jedna poisťovňa, jeden scenár (medzera za číslom je dôležitá):
```
npx playwright test --project=poistenie ziskanie-cien-union -g "EXT-026 "
```
Celá poisťovňa: `npm run ceny:union` (`ceny:allianz`, `ceny:europska`, `ceny:axa`). Čo poisťovňa neponúka, sa tu **preskočí** s dôvodom.

- **Krajina sa nikdy nezamieňa za zónu.** Scenár „Európa“ alebo „Svet“ sa hľadá len tam, kde sa táto možnosť dá naozaj vybrať. Inak je stav „neponúka“ a cena v JSON nie je (stará sa pri porovnaní ignoruje). Pri jednorazovej ceste:
  | | Európa | Svet | Svet okrem USA a Kanady |
  |---|---|---|---|
  | Union | áno | áno | áno („Svet bez vybraných krajín“) |
  | Allianz | áno („Európa a Turecko“) | áno | áno |
  | netfinancie (AXA) | áno | **nie** | **nie** |
  | Európska | **nie** | **nie** | **nie** |
- **Union celoročné – kontakt**: Union ukáže cenu až po zadaní e-mailu a telefónu a **operátor sa na ne môže ozvať** (každý scenár = jeden dopyt). Vymyslený kontakt test nezadá. Vytvor v koreni projektu súbor `.env` (nie je v gite):
  ```
  UNION_EMAIL=meno@firma.sk
  UNION_TELEFON=9xxxxxxxx
  ```
  Telefón bez `+421` a bez nuly. Bez `.env` sa celoročné scenáre Union preskočia. Berie sa plná cena (pred zľavou) balíkov Štandard / Komfort / Premium, jedna cesta max. 60 dní. „Európa“ má Union aj s Egyptom, Tuniskom, Marokom, Izraelom a pod.

### `porovnanie-kalkulacky.spec.js` – poistenie.sk vs. *cieľová* poisťovňa scenára
Ceny AXA (cez netfinancie), Allianz a Európskej berie **z JSON**. Keď tam cena chýba, test spadne a v hláške je príkaz, ktorým ju získaš. Produkt navyše na poistenie.sk = varovanie.

### `porovnanie-vsetky.spec.js` – najširšie porovnanie
Pre každý scenár (TOP aj EXT, jednorazové aj celoročné) porovná **všetky karty** na poistenie.sk s JSON podľa pravidiel nižšie (Cenník poisťovní).
- **Union jednorazové**: porovnávajú sa liečebné náklady pri krytí 250 000 € / 1 000 000 € / skutočné náklady – test na karte poistenie.sk prepne krytie a potom ho vráti. Predvolené 100 000 € Union na webe nemá → „web nemá“.
- **Union a rodina**: Union dáva rodine 15 % zľavu z ceny každej osoby, ale prepínač „Ste rodina?“ ukazuje len maklérom (bežný klient ho na webe nevidí). Pri získaní ceny sa preto z odpovede webu Union vezme cena každej osoby, odráta sa 15 % a sčíta. Povolený rozdiel je 1 cent na osobu (Union počíta z nezaokrúhlenej ceny). Či je zloženie osôb „rodina“, rozhoduje rovnaké pravidlo ako na webe Union (napr. senior 70+ rodinu ruší).
- **Rodinná tarifa Union na poistenie.sk**: web ju ponúkne sám od 2 osôb. Keď scenár nie je rodina, test na karte klikne „Nespĺňame podmienky“ a porovnáva bežnú tarifu.
- **Šport**: scenáre so športom znamenajú *rizikový* šport. Test zapne dlaždicu „Šport“ a potom na každej karte zvolí rizikovú kategóriu. Kde sa zvoliť nedá (AXA REFERENCE), je ponuka „navyše“.

### Cenník poisťovní (`ceny-poistovni/`)
Aby sa nevolali weby poisťovní pri každom teste:
1. `ziskanie-cien/` (lokálne, raz za čas) → uloží ceny poisťovní do `ceny-poistovni/TOP-001.json` …
2. `kalkulacka-scenare`, **PC prehliadače** (`pc/`) a **mobily / tablety** (`mobil/`) potom pre rovnaký scenár porovnajú karty v kroku 2 s cenníkom – **bez volania poisťovní**; rovnako `porovnanie-*` (pravidlá: `helpers/cennik.js` → `porovnajKarty`):
   - **chýba**: poisťovňa alebo produkt má cenu v JSON, ale na poistenie.sk sa nezobrazil → **test spadne**; v hláške je, čo odpovedalo API (aj keď odpovie, že produkt neponúka)
   - **ceny**: iná cena ako v JSON (Allianz, Európska, Union z ich webov, AXA z netfinancie) → **test spadne**
   - **navyše**: ponuka na poistenie.sk, ktorá v JSON nie je → **varovanie** s dôvodom, prečo ju JSON nemá
   - ceny ostatných poisťovní z netfinancie sú v detaile reportu v samostatnej tabuľke len **pre informáciu**
   - cenník **chýba** alebo je pre iné zadanie scenára → **test spadne** (spusti krok 1)
   - cenník **starší ako 7 dní** → porovná sa aj tak, s **varovaním**
- Validácie a komplex s cenníkom neporovnávajú.
- Platnosť zmeníš: `$env:CENNIK_PLATNOST_DNI="14"`; porovnanie s cenníkom vypneš: `$env:CENNIK="vypnuty"`.
- Keď poisťovňa na webe zlyhá, v cenníku ostane jej staršia cena (každá poisťovňa má vlastný dátum `zistene`).
- **Kde to vidieť**: v tabuľkovom reporte stĺpec *Cena / zhoda* („JSON 8/8, chýba: Allianz“ alebo „JSON chýba“; ponuky navyše sú vo *Varovaniach*), po kliknutí na riadok tabuľka *Porovnanie s cenníkom*. V UI / Playwright reporte krok *Kontrola: poisťovne a ceny* – očakávané / zobrazené poisťovne a riadok ✔ / ✘ pre každú cenu.

### `validacia.spec.js` – validácia formulára (krok 1 aj krok 3)
40 testov. **Krok 1** – 31 testov (skupiny „Validácia – …“), ceny nenačítava:
- **zlé údaje → ostane v kroku 1** a pri *správnom* poli je *správna* hláška: prázdny vek, vek pod 18 / nad 99, písmená vo veku, prázdny/neexistujúci/textový dátum, odchod včera (aj celoročné), príchod pred odchodom, 3 osoby s chýbajúcim vekom, „Výber krajiny“ bez krajiny
- **hraničné platné údaje → prejdú do kroku 2**: vek 18 a 99, dospelý + bábätko (0), 8 osôb, odchod dnes, jednodňová cesta, celoročné od dnes
- **správanie**: oprava chyby skryje hlášku, do veku sa nedajú písať písmená, počet osôb = počet políčok pre vek, celoročné skryje „Príchod“, platný e-mail/telefón bez hlášky (kontakt sa **neodosiela**)
- **známe chyby** (`ZNAME_CHYBY` v súbore, označené `test.fail`): neplatný e-mail / telefón ukáže hlášku, ale formulár aj tak pustí do kroku 2; odchod o 2 roky a cesta na 400 dní – krok 1 ich prijme a krok 2 ukáže len všeobecné „Ponuky sa nepodarilo načítať“.

**Ako fungujú známe chyby:** v reporte sú **oranžové „Známa chyba“** (nie červené). Keď vývojári chybu opravia, test bude **červený „Opravené?“** → over to a riadok zo `ZNAME_CHYBY` vymaž. Červená tak znamená vždy niečo nové.

**Krok 3 – „Doplňujúce údaje“** – 9 testov (skupina „Validácia kroku 3 – …“). Každý prejde krok 1 (1 osoba, 30 rokov) → krok 2 (prvá ponuka) → krok 3.
**Bezpečnosť:** platné údaje sa len vpíšu a skontrolujú, formulár sa s nimi **nikdy neodošle** (žiadny návrh zmluvy ani platba). Údaje sú vymyslené (`test@example.com`, „Testovací“, vygenerované rodné čísla).
- **prázdny formulár** → hláška pri každom povinnom poli (e-mail, meno, priezvisko, RČ, telefón, PSČ, ulica, číslo domu, údaje poisteného), ostane v kroku 3
- **zlé formáty** → e-mail s medzerou / bez @, meno s číslicou, priezvisko s apostrofom („Text obsahuje nepovolené znaky.“), telefón (písmená, krátky, dlhý), PSČ (3 číslice, písmená), číslo domu „abc“
- **rodné číslo** → zlý tvar, zlá kontrolná číslica (deliteľnosť 11), neexistujúci mesiac
- **RČ poisteného vs. vek z kroku 1** (presne na deň): 30. narodeniny dnes = OK, až zajtra = chyba, 31 rokov = chyba; ženské RČ (mesiac + 50) a RČ s lomkou = OK
- **platné údaje bez hlášky**: „Anna-Mária“, telefón s medzerami aj bez, PSČ „811 01“ → 81101 a ponúkne mesto Bratislava, číslo domu „12/A“, krajiny SK a CZ
- **„Nastaviť zhodné s poistníkom“** prenesie meno, priezvisko a RČ, zamkne polia a prenáša aj ďalšie zmeny
- **právnická osoba** → IČO a obchodné meno povinné, zlé IČO = hláška, platné IČO doplní obchodné meno z registra
- **RČ poistníka** mladšieho ako 18 rokov alebo s dátumom narodenia v budúcnosti = hláška

Rodné čísla sa generujú podľa dnešného dátumu, takže test funguje každý deň.

### `pc/` – TOP 20 na PC v rôznych prehliadačoch
Chrome, Firefox, Safari (WebKit – na Windows najbližšie k Safari) a Edge (použije Edge nainštalovaný vo Windows). Pre každý scenár:
- vyplní krok 1 a **zmeria čas** načítania ponúk (nad 30 s = varovanie),
- skontroluje, že nič nevytŕča do strany,
- každá karta je viditeľná, celá v okne, má cenu a tlačidlo „Poistiť online“,
- pri páde pridá do reportu snímku stránky (JPEG; všetky snímky: `$env:SNIMKY="vzdy"`), vždy verziu prehliadača.
Ako na webe funguje všade + **porovnanie kariet s cenníkom** (poisťovne aj ceny, viď Cenník poisťovní).

### `mobil/` – TOP 20 na telefóne a tablete
Telefóny: Pixel 7 (Android, Chrome), iPhone 14 (iOS, Safari). Tablety: Galaxy Tab S9, iPad 7. gen.
Nastaví prostredie (telefón: 4G + 4× pomalší procesor; tablet: Wi-Fi + 2×), vyplní krok 1 **dotykom**, skontroluje že nič nevytŕča do strán, načíta ponuky a **zmeria čas**, skontroluje každú kartu (viditeľná, na šírku sa zmestí, cena, celé tlačidlo „Poistiť online“) a pri páde priloží snímku. Nakoniec **porovná karty s cenníkom** (poisťovne aj ceny).

### `komplex/` – KomplexTestMobile, náročnejšie mobilné situácie (Android aj iOS)
Predvolene 5 scenárov (TOP-001, 002, 004, 011, 014), s `KOMPLEX_SCENARE=top20` všetkých 20. Každý v 4 variantoch:

| Variant | Zariadenie | Čo simuluje |
|---|---|---|
| malý telefón | Galaxy S5 (360 px) / iPhone SE (320 px) | 4G + 6× pomalší procesor (starý telefón) |
| otočenie na šírku | Pixel 7 / iPhone 14 na šírku | otočí na výšku a späť, po každom otočení skontroluje karty a ich počet |
| systémové nastavenia | Pixel 7 / iPhone 14 | tmavý režim, obmedzené animácie, písmo 130 % (zapíše, či web tmavý režim podporuje) |
| skutočná klávesnica | Pixel 7 / iPhone 14 | klávesnica zaberie 40 % obrazovky, píše sa po znakoch (80 ms), kontroluje sa, či pole nie je schované pod klávesnicou |

### `old/` – pôvodné testy (nie sú v UI)
- `travel-poistenie.spec.js` – pôvodný test vyplnenia formulára (ponechaný)
- `price-comparison.spec.js` – starší test porovnania s Európskou
- `europska.spec.js` – samostatná kalkulácia na webe Európskej (základ + komplex)

Spustenie: `npm run test:old`

---

## Pomocné súbory (`poistenie-sk/helpers/`)
| Súbor | Čo robí |
|---|---|
| `kalkulacka.js` | ovládanie poistenie.sk: vyplnenie kroku 1, čakanie na ceny, športy, čítanie kariet, sledovanie API a chýb; dotyk (`stlac`, `vpis`), virtuálna klávesnica (`zapniKlavesnicu`), zavretie cookie lišty |
| `sady.js` | logika testov v `pc/`, `mobil/` a `komplex/` – zariadenie, prehliadač, varianty komplexu |
| `mobil.js` | simulácia prostredia (sieť 4G/3G/Wi-Fi, procesor) a spoločné kontroly – pretekanie (hľadá aj v shadow DOM a pseudo-elementoch, napr. tooltipy; známe chyby v `ZNAME_PRETEKANIE` = len varovanie), karty, meranie času, snímka. Používajú ho mobilné aj PC testy. Premenné `MOBIL_SIET`, `MOBIL_CPU` |
| `allianz.js` | prevod scenára na kalkulačku Allianz a výpočet ceny |
| `axa.js` | kalkulačka AXA (teraz nepoužívaná – AXA ide cez netfinancie) |
| `europska.js` | kalkulačka Európskej (vypĺňa sa 2× – základ a komplex) |
| `ziskanie.js` | logika testov `ziskanie-cien/`: zoznam poisťovní, uloženie cien, čítanie cien z cenníka |
| `cennik.js` | zápis a čítanie `ceny-poistovni/*.json` (súbežné testy si zápis neprepíšu), porovnanie kariet |
| `union-rocne.js` | kalkulačka Union – celoročné (kontakt z `.env`) |
| `union.js` | kalkulačka Union (jednorazové) – krajiny cez `ALIASY`, zóny „Európa“ / „Svet“ / „Svet bez vybraných krajín“, prepínanie krytia na karte poistenie.sk |
| `netfinancie.js` | porovnávač netfinancie.sk, párovanie produktov podľa poisťovne a názvu |

## Dáta (`poistenie-sk/data/`)
- `scenare.js` – **TOP 20** scenárov z Excelu (TOP-001 … TOP-020)
- `scenare-rozsirene.js` – **87** ďalších scenárov (EXT-…), duplicity s TOP 20 vynechané
- Samotný Excel sa do repozitára **nenahráva** (repozitár je verejný).

## Report (`reporters/tabulka-reporter.js`)
Prehľadná HTML tabuľka (`tabulka-report/index.html`) – stĺpce ID, Test, Popis, Destinácia, Typ, Dni, Termín, Veky, Osoby, Rodina, Šport, Účel, Výsledok, Dôvod, Cena / zhoda, Varovania, Trvanie; ostatné (ponuky, poznámky, snímky) po kliknutí na riadok; výsledky zelená / červená / oranžová (známa chyba); dá sa stiahnuť ako CSV. Stĺpec „Test“ ukazuje zariadenie/prehliadač, napr. „PC – Firefox“, „mobil – Android“, „komplex iOS – malý telefón“. Odkaz vedie aj na podrobný Playwright report.

---

## Všetky testy v jednom UI
```
npm run ui
```
Otvorí Playwright UI so **všetkými** testami poistenie.sk (1075): kalkulačka, získanie cien, porovnania, validácia, `pc/`, `mobil/`, `komplex/`. Staré a cvičné testy tam nie sú.

- Vľavo je strom priečinkov a súborov – rozbaľ a ▶ spusti súbor, skupinu alebo jeden test; 👁 (watch) ho spustí znova pri každej zmene súboru.
- Do poľa **Filter** môžeš písať text, napr. `TOP-001`, `malý telefón`, `iOS`.
- Pri teste vidíš kroky, snímky, sieť, konzolu.
- Spustiť všetko naraz trvá dlho (desiatky minút) – radšej po skupinách.

## Príkazy
| Čo | Príkaz |
|---|---|
| **všetko v UI** | `npm run ui` |
| kalkulačka (funkčný test) | `npm run test:kalkulacka` |
| porovnanie s cieľovou poisťovňou (z JSON) | `npm run test:porovnanie:ui` |
| získanie cien do JSON zo všetkých poisťovní – v UI | `npm run ceny:ui` |
| všetky poisťovne pre jeden scenár | `npx playwright test --project=poistenie ziskanie-cien-vsetky -g "EXT-026 "` |
| získanie cien jednej poisťovne | `npm run ceny:union` / `ceny:allianz` / `ceny:europska` / `ceny:axa` |
| cena jednej poisťovne pre jeden scenár | `npx playwright test --project=poistenie ziskanie-cien-union -g "EXT-026 "` |
| porovnanie so všetkými (z JSON) | `npm run test:vsetky:ui` |
| validácia formulára (krok 1 aj 3) | `npm run test:validacia:ui` |
| len krok 3 | `npx playwright test validacia -g "Validácia kroku 3"` |
| prehliadače na PC | `npm run test:prehliadace:ui` |
| jeden prehliadač | `npx playwright test pc-firefox` |
| mobily (telefóny) | `npm run test:mobil:ui` |
| tablety | `npm run test:tablet:ui` |
| telefóny + tablety | `npm run test:zariadenia` |
| jedno zariadenie | `npx playwright test mobil-telefon-ios` |
| komplex | `npm run test:komplex:ui` |
| jeden variant | `npx playwright test komplex-ios -g "TOP-001.*malý telefón"` |
| komplex všetkých 20 (PowerShell) | `$env:KOMPLEX_SCENARE="top20"; npm run test:komplex` |
| pomalšia sieť (PowerShell) | `$env:MOBIL_SIET="3g"; npm run test:mobil` |
| jeden scenár všade (bez získania cien) | `npm run test:poistenie -- -g "TOP-005 "` |
| staré testy | `npm run test:old` |

Firefox a Safari (WebKit) treba raz nainštalovať: `npx playwright install firefox webkit`. Edge sa neinštaluje – použije sa ten z Windows.

---

## Automatické testy na GitHube
Súbor `.github/workflows/testy.yml`. Beží na serveroch GitHubu (Linux, bez okna prehliadača).

- **Každý pondelok v noci** (~1:17 v zime / 2:17 v lete) sa spustí sada **`tyzdenne`** = 4 behy po sebe (spolu ~45 min; naraz preťažovali dev server), každý s vlastným reportom:
  - `kalkulacka` – kalkulacka-scenare TOP 20 + cenník
  - `prehliadace` – PC Chrome, Firefox, Safari, Edge (TOP 20) + cenník
  - `mobil` – telefón Android + iOS (TOP 20) + cenník
  - `validacia` – validácia kroku 1 a 3 (bez cenníka)
- **Cenník** berie GitHub z repozitára (`ceny-poistovni/`) → pred pondelkom ho obnov lokálne (`npm run ceny` alebo len TOP: `npx playwright test --project=poistenie ziskanie-cien-vsetky -g "TOP-"`) a pushni.
- **Ručne**: na GitHube záložka **Actions** → vľavo **Testy poistenie.sk** → vpravo **Run workflow** → vyber sadu (`tyzdenne`, `kalkulacka`, `prehliadace`, `mobil`, `validacia`, `zariadenia`, `komplex`) → **Run workflow**.
- **Výsledky na webe** (aj na mobile, nič sa nesťahuje): **https://jojdobre.github.io/playwright-testy/**
  - zoznam behov (posledných 20), pri každej sade počet prešlých / neprešlých a zoznam pádov
  - klik na sadu = celý report; na mobile karty namiesto tabuľky, predvolene len to, čo neprešlo
  - klik na test = detail: chyby, **snímka obrazovky** (len pri páde), porovnanie s cenníkom
  - odkaz je aj v behu na GitHube (Summary)
  - **raz treba zapnúť**: po prvom behu na GitHube → **Settings → Pages → Source: Deploy from a branch → `gh-pages` / `(root)` → Save** (o minútu je web hore)
  - web je verejný (ako repozitár) – sú tam len výsledky testov dev webu, žiadne heslá
- Podrobný Playwright report (trace) sa ukladá len pri páde: beh → **Artifacts** → `playwright-report-<sada>` (7 dní).
- Zlyhaný beh = červený krížik a GitHub pošle e-mail (nastavenie: profil → Settings → Notifications → Actions).
- Na GitHube sa padnutý test raz zopakuje (`retries`), lokálne nie.
- **Európska** a weby poisťovní môžu GitHub blokovať rovnako ako cloud → `ziskanie-cien` spúšťaj lokálne.
- Repozitár je **verejný** → výsledky behov a reporty môže vidieť ktokoľvek. Nedávaj do testov heslá ani interné údaje.
- Týždenný beh vypneš: Actions → Testy poistenie.sk → `···` → **Disable workflow**.

## Známe pády (nie sú chybou testov)
- **TOP-017** – Groupama sa na poistenie.sk nezobrazí (padá na PC vo všetkých prehliadačoch, na mobile aj tablete).
- **Allianz** (12/2026) – API dev servera vracia pre produkty Allianz 503 „Service temporarily unavailable“ → Allianz sa nezobrazí a testy padajú na chýbajúcej poisťovni. Občas rovnako Európska pri viacerých osobách.
- **Validácia krok 1** – 4 známe chyby (oranžové): neplatný e-mail/telefón prejde ďalej, odchod o 2 roky a cesta 400 dní skončia všeobecnou chybou.
- **Varovania CORS** pri celoročných cestách (produkty 63–65, 136–138) – API vracia chybu, web to ustojí; zapisuje sa ako varovanie.
- **Európska** z cloudu – blokovaná WAF; spúšťať lokálne.
