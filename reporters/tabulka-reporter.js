// =============================================================
// Reporter „tabuľka“ – po skončení testov vytvorí HTML stránku
// v štýle Excelu: jeden riadok = jeden test, so vstupnými dátami,
// výsledkom, dôvodom chyby, varovaniami a cenami.
//
// Výstup: tabulka-report/index.html (po behu sa sám otvorí v prehliadači)
// Nastavenie v playwright.config.js:
//   ['./reporters/tabulka-reporter.js', { open: 'always' }]   // alebo 'never'
// Otváranie sa dá vypnúť aj premennou prostredia TABULKA_OPEN=never.
//
// Vstupné dáta berie z príloh testu:
//   scenar.json        – scenár (pridá ho test hneď na začiatku)
//   ponuky.json        – ponuky z poistenie.sk (kalkulacka-scenare.spec.js)
//   porovnanie-*.json  – porovnanie s kalkulačkou (porovnanie-kalkulacky.spec.js)
//                        alebo so všetkými poisťovňami + netfinancie (porovnanie-vsetky.spec.js)
// =============================================================

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ZONY = { 252: 'Európa', 253: 'Celý svet', 254: 'Svet bez USA a Kanady' };
const UCEL = { 1: 'Turistika', 2: 'Pracovná nemanuálna', 4: 'Pracovná manuálna' };
const VYSLEDOK = {
  passed: 'Prešiel', failed: 'Neprešiel', timedOut: 'Neprešiel (čas)',
  skipped: 'Preskočený', interrupted: 'Prerušený',
  // test.fail() – známa chyba webu
  znamaChyba: 'Známa chyba', opravene: 'Opravené? (známa chyba prešla)',
};

const bezFarieb = text => String(text ?? '').replace(/\x1b\[[0-9;]*m/g, '');

function precitajPrilohu(priloha) {
  try {
    const obsah = priloha.body ?? (priloha.path && fs.readFileSync(priloha.path));
    return obsah ? JSON.parse(obsah.toString()) : null;
  } catch {
    return null;
  }
}

// Z chyby Playwrightu vyberieme zrozumiteľný text (bez call logu a kódu)
function textChyby(chyba) {
  const sprava = bezFarieb(chyba.message || chyba.value || '');
  const riadky = sprava.split('\n');
  const koniec = riadky.findIndex(r => /^\s*(Call log:|at |\d+ \|)/.test(r));
  return riadky.slice(0, koniec === -1 ? 12 : koniec).join('\n').trim();
}

// Do stĺpca „Dôvod“: prvý riadok každej chyby (celé znenie je v detaile)
function kratkyDovod(chyby) {
  const prve = chyby.map(c => c.split('\n')[0].replace(/^(Error|TimeoutError): /, '').trim());
  const text = prve.slice(0, 4).join('\n') + (prve.length > 4 ? `\n… a ďalšie (${prve.length - 4})` : '');
  return text.length > 400 ? text.slice(0, 400) + '…' : text;
}

class TabulkaReporter {
  constructor(options = {}) {
    this.open = process.env.TABULKA_OPEN || options.open || 'always';
    this.outputFolder = options.outputFolder || 'tabulka-report';
    this.riadky = new Map(); // test.id → riadok (pri opakovaní platí posledný pokus)
  }

  onBegin(config) {
    this.rootDir = config.rootDir;
    this.zaciatok = new Date();
  }

  onTestEnd(test, result) {
    const prilohy = {};
    for (const a of result.attachments) {
      if (a.contentType === 'application/json') prilohy[a.name] = precitajPrilohu(a);
    }
    const porovnanie = Object.entries(prilohy).find(([meno]) => meno.startsWith('porovnanie-'));
    const scenar = prilohy['scenar.json'] ?? prilohy['ponuky.json']?.scenar ?? porovnanie?.[1]?.scenar ?? null;
    const anotacie = [...test.annotations, ...(result.annotations ?? [])];

    const chyby = result.errors.map(textChyby).filter(Boolean);
    const dovodPreskocenia = [...new Set(anotacie.filter(a => a.type === 'skip').map(a => a.description).filter(Boolean))];

    // Súbor testu (pri zariadeniach je test definovaný v helpers/sady.js,
    // ale patrí do súboru napr. mobil-telefon-ios.spec.js)
    let suiteSuboru = test.parent;
    while (suiteSuboru && suiteSuboru.type !== 'file') suiteSuboru = suiteSuboru.parent;
    const zariadenie = anotacie.find(a => a.type === 'zariadenie')?.description ?? null;

    this.riadky.set(test.id, {
      subor: path.basename(suiteSuboru?.location?.file ?? test.location.file),
      zariadenie,
      nazov: test.title,
      projekt: test.parent.project()?.name ?? '',
      // test.fail(): padol = očakávane (známa chyba), prešiel = chyba je asi opravená
      vysledok: test.expectedStatus === 'failed'
        ? (result.status === 'failed' ? 'znamaChyba' : result.status === 'passed' ? 'opravene' : result.status)
        : result.status,
      trvanie: result.duration,
      scenar,
      chyby,
      dovod: result.status === 'skipped' ? dovodPreskocenia.join('; ')
        : test.expectedStatus === 'failed' && result.status === 'passed'
          ? 'Známa chyba sa už neprejavuje – over a vymaž ju zo ZNAME_CHYBY'
          : kratkyDovod(chyby),
      varovania: [...new Set(anotacie.filter(a => a.type === 'varovanie').map(a => a.description))],
      poznamky: [...new Set(anotacie.filter(a => a.type === 'poznámka').map(a => a.description))],
      cena: [...new Set(anotacie.filter(a => a.type === 'cena').map(a => a.description))].join('; '),
      ponuky: prilohy['ponuky.json']?.ponuky ?? null,
      termin: prilohy['ponuky.json']?.termin ?? porovnanie?.[1]?.termin ?? null,
      porovnanie: porovnanie ? {
        kalkulacka: porovnanie[0].replace(/^porovnanie-|\.json$/g, ''),
        tabulka: porovnanie[1].tabulka,
        // len porovnanie-vsetky.spec.js
        kalkulacky: porovnanie[1].kalkulacky ?? null,
        netfinancie: porovnanie[1].netfinancie ?? null,
        netfinancieChyba: porovnanie[1].netfinancieChyba ?? null,
      } : null,
      // kalkulacka-scenare.spec.js – porovnanie s cenníkom (ceny-poistovni/*.json)
      cennik: prilohy['cennik-porovnanie.json'] ?? null,
      pokus: result.retry,
    });
  }

  async onEnd(result) {
    const riadky = [...this.riadky.values()].map(r => ({
      ...r,
      destinacia: r.scenar ? (r.scenar.destinacia.nazov ?? ZONY[r.scenar.destinacia.zona] ?? '') : '',
      ucel: r.scenar ? UCEL[r.scenar.ucel] ?? r.scenar.ucel : '',
      vysledokText: VYSLEDOK[r.vysledok] ?? r.vysledok,
    }));
    riadky.sort((a, b) => (a.subor + a.nazov + a.projekt).localeCompare(b.subor + b.nazov + b.projekt, 'sk', { numeric: true }));

    const priecinok = path.resolve(this.rootDir ?? process.cwd(), this.outputFolder);
    fs.mkdirSync(priecinok, { recursive: true });
    const subor = path.join(priecinok, 'index.html');
    fs.writeFileSync(subor, html({
      riadky,
      zaciatok: this.zaciatok?.toLocaleString('sk-SK'),
      trvanie: Math.round(result.duration / 1000),
      stav: result.status,
    }));
    console.log(`\nTabuľka výsledkov: ${subor}`);

    if (this.open === 'always' && !process.env.CI) otvor(subor);
  }

  printsToStdio() {
    return false;
  }
}

function otvor(subor) {
  const [prikaz, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', subor]]
    : process.platform === 'darwin' ? ['open', [subor]]
      : ['xdg-open', [subor]];
  try {
    spawn(prikaz, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
  } catch { /* prehliadač sa nepodarilo otvoriť – súbor ostáva na disku */ }
}

// -------------------------------------------------------------
// HTML stránka (dáta sú vložené ako JSON, tabuľku vykreslí JS)
// -------------------------------------------------------------

function html(data) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="sk">
<head>
<meta charset="utf-8">
<title>Výsledky testov – poistenie.sk</title>
<style>
  body { font-family: Calibri, "Segoe UI", Arial, sans-serif; font-size: 13px; margin: 0; color: #222; background: #fff; }
  header { padding: 10px 14px; background: #217346; color: #fff; display: flex; gap: 18px; align-items: center; flex-wrap: wrap; }
  header h1 { font-size: 17px; margin: 0; font-weight: 600; }
  .suhrn span { margin-right: 12px; }
  .nastroje { padding: 8px 14px; background: #f3f3f3; border-bottom: 1px solid #d0d0d0; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
  .nastroje input, .nastroje select, .nastroje button { font: inherit; padding: 3px 6px; }
  .obal { overflow: auto; height: calc(100vh - 92px); }
  table { border-collapse: collapse; width: max-content; min-width: 100%; }
  th, td { border: 1px solid #d4d4d4; padding: 3px 6px; vertical-align: top; text-align: left; }
  th { background: #e9e9e9; position: sticky; top: 0; z-index: 1; cursor: pointer; user-select: none; white-space: nowrap; }
  th.cislo { background: #e9e9e9; }
  td.cislo { background: #f3f3f3; color: #666; text-align: right; }
  tr.passed td.vysledok { background: #c6efce; color: #006100; }
  tr.failed td.vysledok, tr.timedOut td.vysledok, tr.interrupted td.vysledok { background: #ffc7ce; color: #9c0006; }
  tr.skipped td.vysledok { background: #ededed; color: #555; }
  tr.znamaChyba td.vysledok { background: #ffeb9c; color: #9c5700; }
  tr.opravene td.vysledok { background: #ffc7ce; color: #9c0006; font-weight: bold; }
  tr.failed, tr.timedOut { background: #fff5f6; }
  tr.riadok:hover { background: #e8f1fb; cursor: pointer; }
  td.dovod { max-width: 520px; white-space: pre-wrap; }
  td.varovanie { max-width: 280px; white-space: pre-wrap; color: #8a6100; }
  tr.detail > td { background: #fafafa; padding: 10px 14px; }
  .detail h3 { margin: 8px 0 4px; font-size: 13px; }
  .detail pre { white-space: pre-wrap; background: #fff; border: 1px solid #ddd; padding: 6px; margin: 0 0 6px; max-width: 1200px; }
  .detail table { width: auto; min-width: 0; margin-bottom: 6px; }
  .detail th { position: static; }
  .nie { background: #ffc7ce; }
  .ano { background: #c6efce; }
  .skryte { display: none; }
</style>
</head>
<body>
<header>
  <h1>Výsledky testov – poistenie.sk</h1>
  <div class="suhrn" id="suhrn"></div>
</header>
<div class="nastroje">
  <label>Výsledok: <select id="filtrVysledok">
    <option value="">všetky</option><option value="passed">prešli</option>
    <option value="neprešli">neprešli</option><option value="znamaChyba">známe chyby</option>
    <option value="skipped">preskočené</option>
  </select></label>
  <label>Test: <select id="filtrSubor"><option value="">všetky</option></select></label>
  <label>Hľadať: <input id="hladat" placeholder="ID, krajina, poisťovňa, chyba…" size="34"></label>
  <button id="csv">Stiahnuť CSV (Excel)</button>
  <a href="../playwright-report/index.html">Podrobný Playwright report</a>
  <span style="color:#666">Klik na riadok = detail (chyby, ceny)</span>
</div>
<div class="obal"><table id="tabulka"><thead></thead><tbody></tbody></table></div>
<script>
const DATA = ${json};
const STLPCE = [
  ['id', 'ID', r => r.scenar?.id ?? ''],
  ['test', 'Test', r => r.porovnanie ? (r.porovnanie.kalkulacky ? 'všetky poisťovne' : 'vs ' + r.porovnanie.kalkulacka)
    : r.zariadenie ? r.zariadenie
    : (r.nazov.match(/ – (vs \\S+)$/)?.[1] ?? r.subor.replace('.spec.js', ''))],
  ['popis', 'Popis', r => r.scenar?.popis ?? r.nazov],
  ['poistovna', 'Cieľová poisťovňa', r => [r.scenar?.poistovna, r.scenar?.produkt].filter(Boolean).join(' – ')],
  ['destinacia', 'Destinácia', r => r.destinacia],
  ['typ', 'Typ', r => r.scenar ? (r.scenar.typCesty === 2 ? 'Opakované' : 'Jednorazová') : ''],
  ['dni', 'Dni', r => r.scenar?.dni ?? ''],
  ['termin', 'Termín', r => r.termin ? r.termin.odchod + (r.scenar?.typCesty === 2 ? '' : ' – ' + r.termin.prichod) : ''],
  ['veky', 'Veky', r => r.scenar?.veky.join(', ') ?? ''],
  ['osoby', 'Osôb', r => r.scenar?.veky.length ?? ''],
  ['rodina', 'Rodina', r => r.scenar ? (r.scenar.rodina ? 'áno' : 'nie') : ''],
  ['sport', 'Šport', r => r.scenar ? (r.scenar.sport ? 'áno' : 'nie') : ''],
  ['ucel', 'Účel', r => r.ucel],
  ['vysledok', 'Výsledok', r => r.vysledokText],
  ['dovod', 'Dôvod', r => r.dovod],
  ['cena', 'Cena / zhoda', r => r.porovnanie?.kalkulacky ? zhodaVsetky(r.porovnanie)
    : r.porovnanie ? 'zhoda ' + r.porovnanie.tabulka.filter(t => t.zhoda === 'áno').length + '/' + r.porovnanie.tabulka.filter(t => !/^len /.test(t.zhoda)).length
    : [r.cena, cennikSuhrn(r)].filter(Boolean).join(' · ')],
  ['varovanie', 'Varovania', r => r.varovania.length ? r.varovania.length + '× ' + r.varovania[0].split('\\n')[0] : ''],
  ['trvanie', 'Trvanie', r => (r.trvanie / 1000).toFixed(0) + ' s'],
];

// Súhrn pre porovnanie so všetkými poisťovňami: „web 5/6 · netfinancie 2/3“
function zhodaVsetky(p) {
  const pocet = (stlpec) => {
    const s = p.tabulka.filter(t => t[stlpec] === 'áno' || t[stlpec] === 'NIE');
    return s.filter(t => t[stlpec] === 'áno').length + '/' + s.length;
  };
  return 'web ' + pocet('zhoda') + ' · netfinancie ' + (p.netfinancie ? pocet('zhoda netfinancie') : 'chyba');
}

// Súhrn porovnania s cenníkom: „cenník 3/3 · netfinancie 1/1“
function cennikSuhrn(r) {
  const c = r.cennik;
  if (!c) return '';
  if (c.problem) return 'cenník chýba';
  const pocet = s => { const x = c.tabulka.filter(t => t[s] === 'áno' || t[s] === 'NIE'); return x.filter(t => t[s] === 'áno').length + '/' + x.length; };
  const chyba = (c.chybajuce ?? []).filter(x => x.chyba).map(x => x.znacka);
  return 'cenník ' + pocet('zhoda') + ' · netfinancie ' + pocet('zhoda netfinancie') +
    (chyba.length ? ' · CHÝBA ' + chyba.join(', ') : '') + (c.navyse?.length ? ' · navyše ' + c.navyse.join(', ') : '');
}

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cena = c => c == null ? '—' : (c / 100).toFixed(2).replace('.', ',') + ' €';
let triedenie = { stlpec: null, smer: 1 };

// Súhrn
const pocet = s => DATA.riadky.filter(r => s.includes(r.vysledok)).length;
document.getElementById('suhrn').innerHTML =
  '<span>Spustené: ' + esc(DATA.zaciatok) + '</span><span>Trvanie: ' + Math.floor(DATA.trvanie / 60) + ' min ' + DATA.trvanie % 60 + ' s</span>' +
  '<span>Spolu: ' + DATA.riadky.length + '</span><span>✔ Prešli: ' + pocet(['passed']) + '</span>' +
  '<span>✘ Neprešli: ' + pocet(['failed', 'timedOut', 'interrupted', 'opravene']) + '</span><span>⚠ Známe chyby: ' + pocet(['znamaChyba']) + '</span><span>⏭ Preskočené: ' + pocet(['skipped']) + '</span>';

// Filter podľa súboru testov
const subory = [...new Set(DATA.riadky.map(r => r.subor))];
document.getElementById('filtrSubor').innerHTML += subory.map(s => '<option>' + esc(s) + '</option>').join('');

function detail(r) {
  let h = '';
  if (r.scenar) h += '<h3>Vstupné dáta</h3><pre>' + esc(JSON.stringify(r.scenar, null, 2)) + '</pre>';
  if (r.chyby.length) h += '<h3>Chyby (' + r.chyby.length + ')</h3>' + r.chyby.map(c => '<pre>' + esc(c) + '</pre>').join('');
  if (r.varovania.length) h += '<h3>Varovania</h3>' + r.varovania.map(c => '<pre>' + esc(c) + '</pre>').join('');
  if (r.poznamky.length) h += '<h3>Poznámky</h3>' + r.poznamky.map(c => '<pre>' + esc(c) + '</pre>').join('');
  if (r.porovnanie?.kalkulacky) {
    const p = r.porovnanie;
    const kluce = Object.keys(p.tabulka[0] ?? {});
    const farba = v => v === 'áno' ? ' class="ano"' : v === 'NIE' ? ' class="nie"' : '';
    h += '<h3>Porovnanie: poistenie.sk vs web poisťovne a netfinancie.sk</h3><table><tr>' +
      kluce.map(k => '<th>' + esc(k) + '</th>').join('') + '</tr>' +
      p.tabulka.map(t => '<tr>' + kluce.map(k => '<td' + (/^zhoda/.test(k) ? farba(t[k]) : '') + '>' + esc(t[k]) + '</td>').join('') + '</tr>').join('') + '</table>';
    h += '<h3>Kalkulačky poisťovní</h3><table><tr><th>Poisťovňa</th><th>Stav</th><th>Poznámka</th></tr>' +
      p.kalkulacky.map(x => '<tr' + (x.stav === 'chyba' ? ' class="nie"' : x.stav === 'ok' ? ' class="ano"' : '') + '><td>' + esc(x.poistovna) +
        '</td><td>' + esc(x.stav) + '</td><td>' + esc(x.sprava) + '</td></tr>').join('') + '</table>';
    if (p.netfinancieChyba) h += '<h3>netfinancie.sk</h3><pre>' + esc(p.netfinancieChyba) + '</pre>';
    if (p.netfinancie?.length) {
      h += '<h3>Všetky ponuky na netfinancie.sk (' + p.netfinancie.length + ')</h3><table><tr><th>Poisťovňa</th><th>Produkt</th><th>Cena</th></tr>' +
        p.netfinancie.map(n => '<tr><td>' + esc(n.poistovna) + '</td><td>' + esc(n.produkt) + '</td><td>' + cena(n.cena) + '</td></tr>').join('') + '</table>';
    }
  } else if (r.porovnanie) {
    const kluce = Object.keys(r.porovnanie.tabulka[0] ?? {});
    h += '<h3>Porovnanie s kalkulačkou ' + esc(r.porovnanie.kalkulacka) + ' (bežná cena)</h3><table><tr>' +
      kluce.map(k => '<th>' + esc(k) + '</th>').join('') + '</tr>' +
      r.porovnanie.tabulka.map(t => '<tr class="' + (t.zhoda === 'áno' ? 'ano' : 'nie') + '">' +
        kluce.map(k => '<td>' + esc(t[k]) + '</td>').join('') + '</tr>').join('') + '</table>';
  }
  if (r.cennik) {
    h += '<h3>Porovnanie s cenníkom (' + esc(r.cennik.subor) + ')</h3>';
    if (r.cennik.problem) h += '<pre>' + esc(r.cennik.problem) + '</pre>';
    for (const x of r.cennik.chybajuce ?? []) h += '<pre class="' + (x.chyba ? 'nie' : '') + '">' + esc(x.text) + '</pre>';
    if (r.cennik.navyse?.length) h += '<pre>Navyše (nie sú v cenníku): ' + esc(r.cennik.navyse.join(', ')) + '</pre>';
    else {
      const kluce = Object.keys(r.cennik.tabulka[0] ?? {});
      const farba = v => v === 'áno' ? ' class="ano"' : v === 'NIE' ? ' class="nie"' : '';
      h += '<table><tr>' + kluce.map(k => '<th>' + esc(k) + '</th>').join('') + '</tr>' +
        r.cennik.tabulka.map(t => '<tr>' + kluce.map(k => '<td' + (/^zhoda/.test(k) ? farba(t[k]) : '') + '>' + esc(t[k]) + '</td>').join('') + '</tr>').join('') + '</table>';
    }
  }
  if (r.ponuky?.length) {
    h += '<h3>Ponuky na poistenie.sk (' + r.ponuky.length + ')</h3><table><tr><th>Poisťovňa</th><th>Produkt</th><th>Cena na stránke</th><th>Cena z API</th><th>Zhoda</th></tr>' +
      r.ponuky.map(p => '<tr class="' + (p.cenaStranka === p.cenaApi ? '' : 'nie') + '"><td>' + esc(p.poistovna) + '</td><td>' +
        esc((p.produkt ?? '') + (p.opakovaneCesty ? ' (opakované cesty)' : '')) + '</td><td>' + cena(p.cenaStranka) + '</td><td>' +
        cena(p.cenaApi) + '</td><td>' + (p.cenaStranka === p.cenaApi ? 'áno' : 'NIE') + '</td></tr>').join('') + '</table>';
  }
  return h || '<i>Bez podrobností</i>';
}

function vykresli() {
  const fv = document.getElementById('filtrVysledok').value;
  const fs = document.getElementById('filtrSubor').value;
  const q = document.getElementById('hladat').value.toLowerCase();
  let riadky = DATA.riadky.filter(r =>
    (!fv || (fv === 'neprešli' ? ['failed', 'timedOut', 'interrupted', 'opravene'].includes(r.vysledok) : r.vysledok === fv)) &&
    (!fs || r.subor === fs) &&
    (!q || (STLPCE.map(s => s[2](r)).join(' ') + ' ' + r.chyby.join(' ')).toLowerCase().includes(q)));

  if (triedenie.stlpec) {
    const f = STLPCE.find(s => s[0] === triedenie.stlpec)[2];
    riadky = [...riadky].sort((a, b) => String(f(a)).localeCompare(String(f(b)), 'sk', { numeric: true }) * triedenie.smer);
  }

  document.querySelector('#tabulka thead').innerHTML = '<tr><th class="cislo">#</th>' + STLPCE.map(s =>
    '<th data-s="' + s[0] + '">' + s[1] + (triedenie.stlpec === s[0] ? (triedenie.smer > 0 ? ' ▲' : ' ▼') : '') + '</th>').join('') + '</tr>';
  document.querySelector('#tabulka tbody').innerHTML = riadky.map((r, i) =>
    '<tr class="riadok ' + r.vysledok + '" data-i="' + DATA.riadky.indexOf(r) + '"><td class="cislo">' + (i + 1) + '</td>' +
    STLPCE.map(s => '<td class="' + s[0] + '">' + esc(s[2](r)) + '</td>').join('') + '</tr>' +
    '<tr class="detail skryte"><td colspan="' + (STLPCE.length + 1) + '"></td></tr>').join('');
}

document.querySelector('#tabulka thead').addEventListener('click', e => {
  const s = e.target.closest('th')?.dataset.s;
  if (!s) return;
  triedenie = { stlpec: s, smer: triedenie.stlpec === s ? -triedenie.smer : 1 };
  vykresli();
});
document.querySelector('#tabulka tbody').addEventListener('click', e => {
  const tr = e.target.closest('tr.riadok');
  if (!tr) return;
  const d = tr.nextElementSibling;
  if (d.classList.toggle('skryte') === false && !d.firstChild.innerHTML) d.firstChild.innerHTML = detail(DATA.riadky[tr.dataset.i]);
});
['filtrVysledok', 'filtrSubor', 'hladat'].forEach(id => document.getElementById(id).addEventListener('input', vykresli));

// CSV pre Excel (bodkočiarka + BOM, aby Excel správne zobrazil diakritiku)
document.getElementById('csv').addEventListener('click', () => {
  const bunka = t => '"' + String(t ?? '').replace(/"/g, '""') + '"';
  const csv = [STLPCE.map(s => bunka(s[1])).join(';'),
    ...DATA.riadky.map(r => STLPCE.map(s => bunka(s[2](r))).join(';'))].join('\\r\\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'vysledky-testov.csv';
  a.click();
});

vykresli();
</script>
</body>
</html>`;
}

module.exports = TabulkaReporter;
