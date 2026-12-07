// =============================================================
// Rozšírené scenáre z Excelu (hárok „Rozšírené do 100“)
// =============================================================
//
// Všetky scenáre z rozšíreného hárku, ktoré nie sú v TOP 20
// (13 scenárov sa s TOP 20 zhoduje, tie tu nie sú). Polia znamenajú to isté ako v scenare.js.
// Súbor je vygenerovaný z Excelu; zmeny oproti Excelu sú v „poznamka“
// (ručne upravené: EXT-094).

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
  {
    id: 'EXT-053', popis: 'Svet okrem USA/Kanady, rodina 8 os., celoročné – Európska',
    destinacia: { zona: 254 }, ucel: 1, typCesty: 2, dni: 365, veky: [45, 43, 17, 15, 12, 10, 8, 5], rodina: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Cestovné poistenie - ročné',
  },
  {
    id: 'EXT-054', popis: 'Srílanka, rodina 8 os., 15 dní',
    destinacia: { krajina: 85, nazov: 'Srílanka' }, ucel: 1, typCesty: 1, dni: 15, veky: [42, 40, 17, 15, 12, 10, 8, 5], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'REFERENCE',
  },
  {
    id: 'EXT-055', popis: 'Európa, rodina 3 os., 10 dní, šport – Európska',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 10, veky: [57, 55, 16], rodina: true, sport: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Poistenie liečebných nákladov PLUS',
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'EXT-056', popis: 'Tunisko, rodina 2 os., 15 dní – Európska',
    destinacia: { krajina: 143, nazov: 'Tunisko' }, ucel: 1, typCesty: 1, dni: 15, veky: [78, 76], rodina: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Komplexné cestovné poistenie',
  },
  {
    id: 'EXT-057', popis: 'Európa, rodina 2 os., 4 dni – Európska',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 4, veky: [41, 5], rodina: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Komplexné cestovné poistenie',
  },
  {
    id: 'EXT-058', popis: 'Juhoafrická republika, rodina 8 os., celoročné – Union',
    destinacia: { krajina: 158, nazov: 'Juhoafrická republika' }, ucel: 1, typCesty: 2, dni: 365, veky: [44, 42, 17, 15, 12, 10, 8, 5], rodina: true,
    poistovna: 'UNION', produkt: null,
    poznamka: 'Excel: produkt „Celoročne poistenie Klasik“ (ID 110) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-059', popis: 'Európa, 2 osoby, 9 dní – Európska',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 9, veky: [71, 69],
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Komplexné cestovné poistenie PLUS',
  },
  {
    id: 'EXT-060', popis: 'Európa, rodina 2 os., 9 dní – Európska',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 9, veky: [18, 18], rodina: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Komplexné cestovné poistenie PLUS',
  },
  {
    id: 'EXT-061', popis: 'Belgicko, rodina 3 os., celoročné, pracovná nemanuálna – Union',
    destinacia: { krajina: 12, nazov: 'Belgicko' }, ucel: 2, typCesty: 2, dni: 365, veky: [56, 54, 16], rodina: true,
    poistovna: 'UNION', produkt: null,
    poznamka: 'Excel: produkt „Celoročne poistenie Pandemic Plus – 180 dní“ (ID 116) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-062', popis: 'Európa, rodina 2 os., celoročné – Európska',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 2, dni: 366, veky: [37, 8], rodina: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: null,
    poznamka: 'Excel: produkt „Ročné poistenie liečebných nákladov“ (ID 19) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-063', popis: 'India, 1 osoba, 10 dní – Európska',
    destinacia: { krajina: 64, nazov: 'India' }, ucel: 1, typCesty: 1, dni: 10, veky: [52],
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Komplexné cestovné poistenie',
  },
  {
    id: 'EXT-064', popis: 'Európa, rodina 2 os., celoročné, šport – Európska',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 2, dni: 365, veky: [68, 66], rodina: true, sport: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Poistenie liečebných nákladov - ročné',
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'EXT-065', popis: 'Svet okrem SR, rodina 4 os., celoročné, šport – Európska',
    destinacia: { zona: 253 }, ucel: 1, typCesty: 2, dni: 366, veky: [43, 41, 12, 6], rodina: true, sport: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: 'Cestovné poistenie - ročné',
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'EXT-066', popis: 'Európa, rodina 8 os., 3 dni – Európska',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 3, veky: [45, 43, 17, 15, 12, 10, 8, 5], rodina: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: null,
    poznamka: 'Excel: produkt „Liečebné náklady Plus“ (ID 15) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-067', popis: 'Európa, rodina 3 os., celoročné, šport – Európska',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 2, dni: 366, veky: [57, 55, 16], rodina: true, sport: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: null,
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť; Excel: produkt „Ročné cestovné poistenie Plus“ (ID 20) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-068', popis: 'Svet okrem SR, rodina 2 os., celoročné – Európska',
    destinacia: { zona: 253 }, ucel: 1, typCesty: 2, dni: 365, veky: [78, 76], rodina: true,
    poistovna: 'EUROPSKA CESTOVNA POISTOVNA', produkt: null,
    poznamka: 'Excel: produkt „Komplexné cestovné poistenie - ročné PLUS“ (ID 86) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-069', popis: 'Európa, rodina 4 os., 4 dni – Allianz',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 4, veky: [41, 39, 12, 6], rodina: true,
    poistovna: 'ALLIANZ', produkt: null,
    poznamka: 'Excel: produkt „CP online“ (ID 11) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-070', popis: 'Európa, rodina 3 os., 3 dni, pracovná nemanuálna',
    destinacia: { zona: 252 }, ucel: 2, typCesty: 1, dni: 3, veky: [54, 52, 16], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-071', popis: 'Európa, 1 osoba, celoročné, pracovná manuálna',
    destinacia: { zona: 252 }, ucel: 4, typCesty: 2, dni: 365, veky: [75],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-072', popis: 'Európa, rodina 8 os., 1 deň, šport – Allianz',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 1, veky: [43, 41, 17, 15, 12, 10, 8, 5], rodina: true, sport: true,
    poistovna: 'ALLIANZ', produkt: null,
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť; Excel: produkt „CP online“ (ID 11) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-073', popis: 'Európa, 2 osoby, 3 dni, šport – Groupama',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 3, veky: [69, 67], sport: true,
    poistovna: 'GROUPAMA', produkt: null,
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť; Excel: produkt „Standard“ (ID 43) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-074', popis: 'Európa, rodina 4 os., 3 dni, pracovná nemanuálna – Groupama',
    destinacia: { zona: 252 }, ucel: 2, typCesty: 1, dni: 3, veky: [44, 42, 12, 6], rodina: true,
    poistovna: 'GROUPAMA', produkt: null,
    poznamka: 'Excel: produkt „Standard“ (ID 43) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-075', popis: 'Svet okrem USA/Kanady, rodina 2 os., 10 dní, šport',
    destinacia: { zona: 254 }, ucel: 1, typCesty: 1, dni: 10, veky: [38, 5], rodina: true, sport: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'EXT-076', popis: 'Čína, 2 osoby, 13 dní, pracovná nemanuálna',
    destinacia: { krajina: 62, nazov: 'Čína' }, ucel: 2, typCesty: 1, dni: 13, veky: [68, 66],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-077', popis: 'Malta, 1 osoba, 5 dní, pracovná manuálna',
    destinacia: { krajina: 97, nazov: 'Malta' }, ucel: 4, typCesty: 1, dni: 5, veky: [18],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-078', popis: 'Austrália, rodina 8 os., celoročné, pracovná manuálna – Groupama',
    destinacia: { krajina: 8, nazov: 'Austrália' }, ucel: 4, typCesty: 2, dni: 366, veky: [46, 44, 17, 15, 12, 10, 8, 5], rodina: true,
    poistovna: 'GROUPAMA', produkt: null,
    poznamka: 'Excel: „Ročné – dlhodobý pobyt“ → typ 2; Excel: produkt „Standard“ (ID 43) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-079', popis: 'Mexiko, rodina 2 os., 13 dní, šport',
    destinacia: { krajina: 95, nazov: 'Mexiko' }, ucel: 1, typCesty: 1, dni: 13, veky: [34, 8], rodina: true, sport: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'EXT-080', popis: 'Albánsko, rodina 3 os., 8 dní, šport – Allianz',
    destinacia: { krajina: 2, nazov: 'Albánsko' }, ucel: 1, typCesty: 1, dni: 8, veky: [55, 53, 16], rodina: true, sport: true,
    poistovna: 'ALLIANZ', produkt: null,
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť; Excel: produkt „CP online“ (ID 11) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-081', popis: 'Slovensko, 1 osoba, 5 dní – Allianz',
    destinacia: { krajina: 258, nazov: 'Slovensko' }, ucel: 1, typCesty: 1, dni: 5, veky: [76],
    poistovna: 'ALLIANZ', produkt: null,
    poznamka: 'Excel: produkt „CP online“ (ID 11) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-082', popis: 'Švajčiarsko, rodina 3 os., celoročné, šport – Groupama',
    destinacia: { krajina: 60, nazov: 'Švajčiarsko' }, ucel: 1, typCesty: 2, dni: 365, veky: [58, 56, 16], rodina: true, sport: true,
    poistovna: 'GROUPAMA', produkt: null,
    poznamka: 'Excel: „Ročné – dlhodobý pobyt“ → typ 2; Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť; Excel: produkt „Exclusive“ (ID 44) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-083', popis: 'Európa, 1 osoba, 1 deň, šport',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 1, veky: [49], sport: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
    poznamka: 'Excel: športové pripoistenie 2. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'EXT-084', popis: 'Poľsko, 2 osoby, 5 dní, šport',
    destinacia: { krajina: 114, nazov: 'Poľsko' }, ucel: 1, typCesty: 1, dni: 5, veky: [65, 63], sport: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
    poznamka: 'Excel: účel „Štúdium“ sa už nepoužíva → Turistika; Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'EXT-085', popis: 'Ruská federácia (Rusko) - Neeurópska časť, rodina 2 os., 35 dní – Groupama',
    destinacia: { krajina: 172, nazov: 'Ruská federácia (Rusko) - Neeurópska časť' }, ucel: 1, typCesty: 1, dni: 35, veky: [79, 77], rodina: true,
    poistovna: 'GROUPAMA', produkt: null,
    poznamka: 'Excel: produkt „Standard“ (ID 43) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-086', popis: 'Maroko, rodina 4 os., 2 dni, šport',
    destinacia: { krajina: 90, nazov: 'Maroko' }, ucel: 1, typCesty: 1, dni: 2, veky: [40, 38, 12, 6], rodina: true, sport: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'KOMFORT',
    poznamka: 'Excel: športové pripoistenie 1. úroveň – na stránke je len zapnúť/vypnúť',
  },
  {
    id: 'EXT-087', popis: 'Švédsko, rodina 2 os., 146 dní – Groupama',
    destinacia: { krajina: 134, nazov: 'Švédsko' }, ucel: 1, typCesty: 1, dni: 146, veky: [42, 5], rodina: true,
    poistovna: 'GROUPAMA', produkt: null,
    poznamka: 'Excel: účel „Štúdium“ sa už nepoužíva → Turistika; Excel: produkt „Standard“ (ID 43) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-088', popis: 'Bosna a Hercegovina, rodina 2 os., 10 dní – Groupama',
    destinacia: { krajina: 17, nazov: 'Bosna a Hercegovina' }, ucel: 1, typCesty: 1, dni: 10, veky: [72, 70], rodina: true,
    poistovna: 'GROUPAMA', produkt: null,
    poznamka: 'Excel: produkt „Standard“ (ID 43) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-089', popis: 'Fínsko, 1 osoba, 5 dní, pracovná nemanuálna – Union',
    destinacia: { krajina: 42, nazov: 'Fínsko' }, ucel: 2, typCesty: 1, dni: 5, veky: [77],
    poistovna: 'UNION', produkt: null,
    poznamka: 'Excel: produkt „Krátkodobé poistenie“ (ID 14) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-090', popis: 'Island, rodina 8 os., 4 dni',
    destinacia: { krajina: 68, nazov: 'Island' }, ucel: 1, typCesty: 1, dni: 4, veky: [42, 40, 17, 15, 12, 10, 8, 5], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-091', popis: 'Írsko, rodina 3 os., 12 dní',
    destinacia: { krajina: 65, nazov: 'Írsko' }, ucel: 1, typCesty: 1, dni: 12, veky: [54, 52, 16], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-092', popis: 'Jordánsko, 1 osoba, 8 dní',
    destinacia: { krajina: 72, nazov: 'Jordánsko' }, ucel: 1, typCesty: 1, dni: 8, veky: [75],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-094', popis: 'Európa, 1 osoba, 3 dni, pracovná nemanuálna',
    destinacia: { zona: 252 }, ucel: 2, typCesty: 1, dni: 3, veky: [18],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
    poznamka: 'Excel: vek 17 → 18 (hlavný poistenec musí mať minimálne 18 rokov)',
  },
  {
    id: 'EXT-095', popis: 'Chorvátsko, rodina 2 os., 8 dní',
    destinacia: { krajina: 57, nazov: 'Chorvátsko' }, ucel: 1, typCesty: 1, dni: 8, veky: [35, 0], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-096', popis: 'Česká republika, rodina 2 os., 3 dni',
    destinacia: { krajina: 32, nazov: 'Česká republika' }, ucel: 1, typCesty: 1, dni: 3, veky: [18, 17], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-097', popis: 'Taliansko, 2 osoby, 4 dni',
    destinacia: { krajina: 70, nazov: 'Taliansko' }, ucel: 1, typCesty: 1, dni: 4, veky: [65, 70],
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-098', popis: 'Európa, rodina 8 os., 3 dni – Union',
    destinacia: { zona: 252 }, ucel: 1, typCesty: 1, dni: 3, veky: [40, 39, 17, 15, 12, 10, 8, 5], rodina: true,
    poistovna: 'UNION', produkt: null,
    poznamka: 'Excel: produkt „Krátkodobé poistenie“ (ID 14) – na novom frontende treba overiť názov, kontroluje sa len poisťovňa',
  },
  {
    id: 'EXT-099', popis: 'Veľká Británia, rodina 3 os., 4 dni',
    destinacia: { krajina: 45, nazov: 'Veľká Británia' }, ucel: 1, typCesty: 1, dni: 4, veky: [35, 34, 5], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
  {
    id: 'EXT-100', popis: 'Svet okrem SR, rodina 4 os., 9 dní',
    destinacia: { zona: 253 }, ucel: 1, typCesty: 1, dni: 9, veky: [45, 44, 16, 12], rodina: true,
    poistovna: 'AXA ASSISTANCE', produkt: 'EXCELENT',
  },
];
