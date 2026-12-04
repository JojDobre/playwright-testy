// =============================================================
// TOP 20 scenárov z Excelu „scenare-cestovne-poistenie.xlsx“
// =============================================================
//
// Čo znamenajú polia:
//   destinacia  { zona: ID } alebo { krajina: ID, nazov } – ID sú rovnaké ako
//               data-test-id na stránke (Step1.zone.252, Step1.country.57);
//               nazov sa používa na weboch poisťovní
//   ucel        1 = Turistika, 2 = Pracovná nemanuálna, 4 = Pracovná manuálna
//   typCesty    1 = Jednorazová cesta, 2 = Opakované cesty behom roku
//               (pri type 2 sa zadáva len dátum začiatku)
//   dni         dĺžka cesty; začiatok je vždy ZAJTRA
//   veky        vek každej osoby (počet osôb = počet vekov)
//   rodina      true = zaškrtnúť „Cestujete ako rodina?“ (Excel: Rodinný variant Áno)
//   sport       true = v kroku 2 zapnúť pripoistenie „sporty“
//   poistovna   názov poisťovne tak, ako ho vracia API (stačí časť názvu)
//   produkt     názov produktu; null = kontroluje sa len, že poisťovňa
//               má aspoň jednu ponuku
//   poznamka    zmena oproti Excelu (Excel je zo starého frontendu)

module.exports = [
  {
    id: 'TOP-001', popis: 'Európa, 1 osoba, 4 dni',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 4, veky: [18],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-002', popis: 'Chorvátsko, rodina 2 osoby, 8 dní',
    destinacia: { krajina: 57, nazov: 'Chorvátsko' }, ucel: 1, typCesty: 1, dni: 8, veky: [34, 8], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-003', popis: 'Česko, 1 osoba, 3 dni',
    destinacia: { krajina: 32, nazov: 'Česká republika' }, ucel: 1, typCesty: 1, dni: 3, veky: [49],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-004', popis: 'Rakúsko, 2 seniori, 1 deň, šport',
    destinacia: { krajina: 163, nazov: 'Rakúsko' }, ucel: 1, typCesty: 1, dni: 1, veky: [65, 63], sport: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'TOP-005', popis: 'Taliansko, rodina 4 osoby, 4 dni',
    destinacia: { krajina: 70, nazov: 'Taliansko' }, ucel: 1, typCesty: 1, dni: 4, veky: [40, 38, 12, 6], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-006', popis: 'Maďarsko, rodina 8 osôb, 3 dni',
    destinacia: { krajina: 59, nazov: 'Maďarsko' }, ucel: 1, typCesty: 1, dni: 3, veky: [42, 40, 17, 15, 12, 10, 8, 5], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-007', popis: 'Svet okrem SR, rodina 3 osoby, 9 dní',
    destinacia: { zona: 253 }, ucel: 1, typCesty: 1, dni: 9, veky: [54, 52, 16], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-008', popis: 'Veľká Británia, senior 75 r., 4 dni',
    destinacia: { krajina: 45, nazov: 'Veľká Británia' }, ucel: 1, typCesty: 1, dni: 4, veky: [75],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-009', popis: 'Svet okrem USA/Kanady, rodina 2 osoby, 16 dní',
    destinacia: { zona: 254 }, ucel: 1, typCesty: 1, dni: 16, veky: [38, 5], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-010', popis: 'Poľsko, 2 seniori, 3 dni',
    destinacia: { krajina: 114, nazov: 'Poľsko' }, ucel: 1, typCesty: 1, dni: 3, veky: [68, 66],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-011', popis: 'USA, 1 osoba, 9 dní',
    destinacia: { krajina: 150, nazov: 'USA' }, ucel: 1, typCesty: 1, dni: 9, veky: [18],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-012', popis: 'Turecko, rodina 2 osoby, 8 dní',
    destinacia: { krajina: 144, nazov: 'Turecko' }, ucel: 1, typCesty: 1, dni: 8, veky: [34, 8], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-013', popis: 'Európa, rodina 2 osoby, 3 dni – Union',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 3, veky: [41, 9], rodina: true,
    poistovna: 'UNION', produkt: null,
    poznamka: 'Excel: „Krátkodobé poistenie“ (ID 14) – názov produktu na novom frontende treba overiť',
  },
  {
    id: 'TOP-014', popis: 'Európa, opakované cesty, pracovná manuálna',
    destinacia: { zona: 252 }, ucel: 4, typCesty: 2, dni: 365, veky: [49],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-015', popis: 'Egypt, 2 seniori, celoročné – Allianz',
    destinacia: { krajina: 38, nazov: 'Egypt' }, ucel: 1, typCesty: 2, dni: 365, veky: [68, 66],
    poistovna: 'ALLIANZ', produkt: null,
    poznamka: 'Excel: „Ročné – dlhodobý pobyt“ → typ 2; produkt „CP online“ už neexistuje (teraz Max / Extra)',
  },
  {
    id: 'TOP-016', popis: 'Európa, pracovná nemanuálna, 2 osoby, 3 dni',
    destinacia: { zona: 252 }, ucel: 2, typCesty: 1, dni: 3, veky: [65, 63],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'TOP-017', popis: 'Európa, senior 72 r., celoročné – Groupama',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 2, dni: 365, veky: [72],
    poistovna: 'GROUPAMA', produkt: null,
    poznamka: 'Excel: účel „Štúdium, au-pair“ sa už nepoužíva → Turistika; „Ročné“ → typ 2',
  },
  {
    id: 'TOP-018', popis: 'Európa, rodina 4 osoby, 4 dni, šport',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 4, veky: [40, 38, 12, 6], rodina: true, sport: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
    poznamka: 'Excel: športové pripoistenie 2. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'TOP-019', popis: 'Nový Zéland, rodina 3 osoby, 17 dní, šport – Európska',
    destinacia: { krajina: 109, nazov: 'Nový Zéland' }, ucel: 1, typCesty: 1, dni: 17, veky: [38, 8, 4], rodina: true, sport: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Cestovné poistenie PLUS',
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'TOP-020', popis: 'Rusko (európska časť), rodina 8 osôb, 6 dní',
    destinacia: { krajina: 121, nazov: 'Ruská federácia (Rusko) - Európska časť' }, ucel: 1, typCesty: 1, dni: 6, veky: [42, 40, 17, 15, 12, 10, 8, 5], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'REFERENCE',
  },
];
