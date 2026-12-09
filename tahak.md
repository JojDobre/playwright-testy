# Kalkulačka poistenie.sk (bez porovnávania s poisťovňami, kontroluje len FE a API)

## Všetky scenáre (TOP-001 až TOP-020 a EXT-013 až EXT-100)
npx playwright test --project=poistenie kalkulacka-scenare

## Jeden scenár (za ID nechaj medzeru, aby TOP-001 nezachytil aj TOP-0010)
npx playwright test --project=poistenie kalkulacka-scenare -g "TOP-001 "

## Viac scenárov naraz
npx playwright test --project=poistenie kalkulacka-scenare -g "TOP-001 |TOP-004 |EXT-063 "



# Porovnanie s kalkulačkou jednej poisťovne (porovnava len poistovnu so scenarom)

## Všetko
npx playwright test --project=poistenie porovnanie-kalkulacky

## Len scenáre pre AXA
npx playwright test --project=poistenie porovnanie-kalkulacky -g "vs AXA"

## Len scenáre pre Allianz
npx playwright test --project=poistenie porovnanie-kalkulacky -g "vs Allianz"

## Len scenáre pre Európsku (po jednom, kvôli captche)
npx playwright test --project=poistenie porovnanie-kalkulacky -g "vs Európska" --workers=1

## Len 1 scenár
npx playwright test --project=poistenie porovnanie-kalkulacky -g "EXT-063 "



# Porovnanie so všetkými poisťovňami a netfinancie.sk

## Všetko (2 paralelne)
npx playwright test --project=poistenie porovnanie-vsetky --workers=2

## 1 scenár
npx playwright test --project=poistenie porovnanie-vsetky -g "TOP-001 "

## Viac scenárov
npx playwright test --project=poistenie porovnanie-vsetky -g "TOP-001 |TOP-011 |EXT-077 " --workers=2




# Staršie samostatné testy poistenie.sk a Európskej

## Vyplnenie cestovného poistenia na poistenie.sk (pôvodný test)
npx playwright test --project=poistenie travel-poistenie

## UI režim (Ku ktorémukoľvek príkazu vyššie pridaj --ui)
npx playwright test --project=poistenie porovnanie-vsetky --ui
npx playwright test --project=poistenie --ui

# Užitočné prepínače (Pridávajú sa na koniec ktoréhokoľvek príkazu)
--workers=1: testy bežia po jednom (užitočné pri Európskej a captche).
--headless: bez okna prehliadača. Predvolene sa prehliadač zobrazuje.
--retries=1: test, ktorý zlyhá, sa raz zopakuje.
--list: len vypíše, ktoré testy by sa spustili, nič nespustí. Hodí sa na kontrolu filtra -g.