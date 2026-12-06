// =============================================================
// Ďalších 40 scenárov z Excelu (hárok „Rozšírené do 100“)
// =============================================================
//
// Sú to prvé 4 desiatky scenárov z rozšíreného hárku, ktoré nie sú v TOP 20
// (EXT-013 až EXT-052). Polia znamenajú to isté ako v scenare.js.
// Súbor je vygenerovaný z Excelu; zmeny oproti Excelu sú v „poznamka“.

module.exports = [
  {
    id: 'EXT-013', popis: 'Španielsko, 1 osoba, 8 dní',
    destinacia: { krajina: 39, nazov: 'Španielsko' }, ucel: 1, typCesty: 1, dni: 8, veky: [49],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-014', popis: 'Egypt, 2 osoby, 8 dní',
    destinacia: { krajina: 38, nazov: 'Egypt' }, ucel: 1, typCesty: 1, dni: 8, veky: [65, 63],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-015', popis: 'Grécko, rodina 4 os., 8 dní',
    destinacia: { krajina: 52, nazov: 'Grécko' }, ucel: 1, typCesty: 1, dni: 8, veky: [40, 38, 12, 6], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-016', popis: 'Nemecko, rodina 8 os., 4 dni',
    destinacia: { krajina: 33, nazov: 'Nemecko' }, ucel: 1, typCesty: 1, dni: 4, veky: [42, 40, 17, 15, 12, 10, 8, 5], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-017', popis: 'Ukrajina, rodina 3 os., 5 dní',
    destinacia: { krajina: 148, nazov: 'Ukrajina' }, ucel: 1, typCesty: 1, dni: 5, veky: [54, 52, 16], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-018', popis: 'Bulharsko, 1 osoba, 8 dní',
    destinacia: { krajina: 14, nazov: 'Bulharsko' }, ucel: 1, typCesty: 1, dni: 8, veky: [75],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-019', popis: 'Ruská federácia (Rusko) - Európska časť, rodina 2 os., 6 dní',
    destinacia: { krajina: 121, nazov: 'Ruská federácia (Rusko) - Európska časť' }, ucel: 1, typCesty: 1, dni: 6, veky: [38, 5], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'REFERENCE',
  },
  {
    id: 'EXT-020', popis: 'Spojené arabské emiráty, 2 osoby, 8 dní',
    destinacia: { krajina: 182, nazov: 'Spojené arabské emiráty' }, ucel: 1, typCesty: 1, dni: 8, veky: [68, 66],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-021', popis: 'Švajčiarsko, 1 osoba, 5 dní',
    destinacia: { krajina: 60, nazov: 'Švajčiarsko' }, ucel: 1, typCesty: 1, dni: 5, veky: [18],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-022', popis: 'Francúzsko, rodina 2 os., 4 dni',
    destinacia: { krajina: 43, nazov: 'Francúzsko' }, ucel: 1, typCesty: 1, dni: 4, veky: [34, 8], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-023', popis: 'Thajsko, 1 osoba, 19 dní – Groupama',
    destinacia: { krajina: 140, nazov: 'Thajsko' }, ucel: 1, typCesty: 1, dni: 19, veky: [18],
    poistovna: 'GROUPAMA', produkt: null,
    poznamka: 'Excel: produkt „Standard“ (ID 43) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-024', popis: 'Cyprus, 1 osoba, 8 dní',
    destinacia: { krajina: 31, nazov: 'Cyprus' }, ucel: 1, typCesty: 1, dni: 8, veky: [49],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-025', popis: 'Izrael, 2 osoby, 8 dní',
    destinacia: { krajina: 69, nazov: 'Izrael' }, ucel: 1, typCesty: 1, dni: 8, veky: [65, 63],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-026', popis: 'Slovinsko, rodina 4 os., 4 dni, šport',
    destinacia: { krajina: 133, nazov: 'Slovinsko' }, ucel: 1, typCesty: 1, dni: 4, veky: [40, 38, 12, 6], rodina: true, sport: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'EXT-027', popis: 'Holandsko, rodina 8 os., 4 dni',
    destinacia: { krajina: 106, nazov: 'Holandsko' }, ucel: 1, typCesty: 1, dni: 4, veky: [42, 40, 17, 15, 12, 10, 8, 5], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-028', popis: 'Nórsko, rodina 3 os., 4 dni',
    destinacia: { krajina: 107, nazov: 'Nórsko' }, ucel: 1, typCesty: 1, dni: 4, veky: [54, 52, 16], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-029', popis: 'Srbsko, 1 osoba, 3 dni',
    destinacia: { krajina: 256, nazov: 'Srbsko' }, ucel: 1, typCesty: 1, dni: 3, veky: [75],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-030', popis: 'Portugalsko, rodina 2 os., 5 dní',
    destinacia: { krajina: 117, nazov: 'Portugalsko' }, ucel: 1, typCesty: 1, dni: 5, veky: [38, 5], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-031', popis: 'Európa, rodina 2 os., 8 dní',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 8, veky: [68, 66], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'KOMFORT',
  },
  {
    id: 'EXT-032', popis: 'Európa, 1 osoba, 4 dni – Allianz',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 4, veky: [18],
    poistovna: 'ALLIANZ', produkt: null,
    poznamka: 'Excel: produkt „CP online“ (ID 11) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-033', popis: 'Európa, 1 osoba, 4 dni – Union',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 4, veky: [18],
    poistovna: 'UNION', produkt: null,
    poznamka: 'Excel: produkt „Krátkodobé poistenie“ (ID 14) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-034', popis: 'Európa, rodina 2 os., 8 dní',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 8, veky: [18, 18], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: null,
    poznamka: 'Excel: produkt „REFERENCE SuperPlus“ (ID 62) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-035', popis: 'Európa, rodina 2 os., 8 dní – Allianz',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 8, veky: [35, 8], rodina: true,
    poistovna: 'ALLIANZ', produkt: null,
    poznamka: 'Excel: produkt „Európa Basic“ (ID 12) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-036', popis: 'Európa, rodina 2 os., 8 dní',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 8, veky: [34, 8], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: null,
    poznamka: 'Excel: produkt „REFERENCE Plus“ (ID 60) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-037', popis: 'Európa, 1 osoba, 5 dní',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 5, veky: [49],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-038', popis: 'Európa, rodina 2 os., 8 dní',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 8, veky: [65, 63], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: null,
    poznamka: 'Excel: produkt „REFERENCE Super“ (ID 61) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-039', popis: 'Nový Zéland, 1 osoba, 17 dní, šport – Európska',
    destinacia: { krajina: 109, nazov: 'Nový Zéland' }, ucel: 1, typCesty: 1, dni: 17, veky: [18], sport: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Cestovné poistenie PLUS',
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'EXT-040', popis: 'Maurícius, rodina 2 os., 12 dní – Allianz',
    destinacia: { krajina: 181, nazov: 'Maurícius' }, ucel: 1, typCesty: 1, dni: 12, veky: [50, 48], rodina: true,
    poistovna: 'ALLIANZ', produkt: 'Extra',
  },
  {
    id: 'EXT-041', popis: 'Európa, rodina 4 os., 5 dní',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 5, veky: [40, 38, 12, 6], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'KOMFORT',
  },
  {
    id: 'EXT-042', popis: 'Kapverdy, rodina 2 os., 9 dní – Groupama',
    destinacia: { krajina: 210, nazov: 'Kapverdy' }, ucel: 1, typCesty: 1, dni: 9, veky: [38, 8], rodina: true,
    poistovna: 'GROUPAMA', produkt: null,
    poznamka: 'Excel: produkt „Optimum“ (ID 42) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-043', popis: 'Európa, 1 osoba, 5 dní – Groupama',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 5, veky: [53],
    poistovna: 'GROUPAMA', produkt: null,
    poznamka: 'Excel: produkt „Exclusive“ (ID 44) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-044', popis: 'Japonsko, 2 osoby, 12 dní – Allianz',
    destinacia: { krajina: 73, nazov: 'Japonsko' }, ucel: 1, typCesty: 1, dni: 12, veky: [66, 64],
    poistovna: 'ALLIANZ', produkt: 'Max',
  },
  {
    id: 'EXT-045', popis: 'Európa, rodina 2 os., 8 dní – Európska',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 8, veky: [37, 8], rodina: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Cestovné poistenie PLUS',
  },
  {
    id: 'EXT-046', popis: 'Európa, 1 osoba, celoročné – Európska',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 2, dni: 366, veky: [52],
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Poistenie liečebných nákladov - ročné',
  },
  {
    id: 'EXT-047', popis: 'Európa, rodina 2 os., celoročné – Union',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 2, dni: 366, veky: [36, 8], rodina: true,
    poistovna: 'UNION', produkt: null,
    poznamka: 'Excel: produkt „Celoročne poistenie Komfort“ (ID 111) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-048', popis: 'Južná Kórea, 2 osoby, 22 dní – Európska',
    destinacia: { krajina: 78, nazov: 'Južná Kórea' }, ucel: 1, typCesty: 1, dni: 22, veky: [68, 66],
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Cestovné poistenie PLUS',
  },
  {
    id: 'EXT-049', popis: 'Rumunsko, rodina 4 os., 20 dní – Európska',
    destinacia: { krajina: 120, nazov: 'Rumunsko' }, ucel: 1, typCesty: 1, dni: 20, veky: [43, 41, 12, 6], rodina: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Poistenie liečebných nákladov PLUS',
  },
  {
    id: 'EXT-050', popis: 'Európa, rodina 2 os., celoročné – Union',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 2, dni: 366, veky: [51, 49], rodina: true,
    poistovna: 'UNION', produkt: null,
    poznamka: 'Excel: produkt „Celoročne poistenie Komfort storno“ (ID 112) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-051', popis: 'Európa, 2 osoby, celoročné – Union',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 2, dni: 365, veky: [67, 65],
    poistovna: 'UNION', produkt: null,
    poznamka: 'Excel: produkt „Celoročne poistenie Pandemic Komfort storno“ (ID 115) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-052', popis: 'Kuba, rodina 4 os., celoročné – Union',
    destinacia: { krajina: 30, nazov: 'Kuba' }, ucel: 1, typCesty: 2, dni: 366, veky: [42, 40, 12, 6], rodina: true,
    poistovna: 'UNION', produkt: null,
    poznamka: 'Excel: produkt „Celoročne poistenie Pandemic Komfort“ (ID 114) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
];
