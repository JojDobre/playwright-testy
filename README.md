# Playwright QA Lab – dve testovacie stránky

Toto sú dve samostatné, jednoduché webové aplikácie bez backendu a bez externých závislostí.

## Spustenie

1. Rozbaľ priečinok.
2. Otvor dva PowerShell terminály v koreňovom priečinku `playwright-qa-lab-pages`.
3. V prvom termináli spusti:

   `cd app-a`

   `npx --yes http-server -p 3000`

4. V druhom termináli spusti:

   `cd app-b`

   `npx --yes http-server -p 3001`

5. Otvor:
   - Aplikácia A: http://localhost:3000
   - Aplikácia B: http://localhost:3001

Ak nechceš použiť `http-server`, môžeš použiť ľubovoľný lokálny statický server. Odporúčam stránky nespúšťať cez `file://`, pretože pri automatizovaných testoch je lepšie mať stabilné HTTP adresy.

## Čo aplikácie robia

- Obe majú formulár na vytvorenie zákazníka/kontaktu.
- Obe zobrazujú uložené záznamy v tabuľke.
- Obe umožňujú záznam odstrániť.
- Povinné polia a e-mail validuje HTML formulár.
- Dáta sa ukladajú do `localStorage` v prehliadači.
- Aplikácie používajú rozdielne názvy polí, texty a vizuálny štýl, ale obsahujú porovnateľné údaje.

## Dôležité pre Playwright

Aplikácie bežia na rozdielnych portoch, takže majú oddelené úložiská `localStorage`. Test bude musieť otvoriť obe stránky a údaje do nich vložiť samostatne. Neskôr môžeme pridať API a databázy, ale na učenie locatorov, formulárov, assertions a porovnávania dát je toto jednoduchší začiatok.
