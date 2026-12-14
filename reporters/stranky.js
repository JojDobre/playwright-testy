// =============================================================
// Prehľadová stránka behov pre GitHub Pages
// =============================================================
// Volá ho GitHub Actions (.github/workflows/testy.yml, job „zverejnenie“):
//
//   node reporters/stranky.js <web> <nove> <id behu> <udalosť> <odkaz na beh>
//
//   <web>   priečinok webu (vetva gh-pages) – behy/<id behu>/<sada>/index.html
//   <nove>  stiahnuté reporty tohto behu: <nove>/tabulka-report-<sada>/{index.html,suhrn.json,snimky/}
//
// Do <web> pridá nový beh, nechá posledných MAX_BEHOV a prepíše <web>/index.html
// (zoznam behov, pri každom sady s počtami a padnutými testami).
// Lokálne vyskúšanie: node reporters/stranky.js /tmp/web /tmp/nove test-1 rucne https://github.com

const fs = require('fs');
const path = require('path');

const MAX_BEHOV = 20; // GitHub Pages má limit 1 GB
const PORADIE = ['kalkulacka', 'prehliadace', 'mobil', 'validacia', 'zariadenia', 'komplex'];

const [web, nove, idBehu, udalost = '', odkaz = ''] = process.argv.slice(2);
if (!web || !nove || !idBehu) {
  console.error('Použitie: node reporters/stranky.js <web> <nove> <id behu> [udalosť] [odkaz]');
  process.exit(1);
}

const citaj = subor => { try { return JSON.parse(fs.readFileSync(subor, 'utf8')); } catch { return null; } };

// ---------- 1. nový beh ----------
const behy = path.join(web, 'behy');
const ciel = path.join(behy, idBehu);
fs.mkdirSync(ciel, { recursive: true });

const sady = [];
for (const meno of fs.existsSync(nove) ? fs.readdirSync(nove) : []) {
  const sada = meno.replace(/^tabulka-report-/, '');
  const zdroj = path.join(nove, meno);
  if (!fs.existsSync(path.join(zdroj, 'index.html'))) continue;
  fs.cpSync(zdroj, path.join(ciel, sada), { recursive: true });
  sady.push({ ...(citaj(path.join(zdroj, 'suhrn.json')) ?? {}), sada });
}
sady.sort((a, b) => (PORADIE.indexOf(a.sada) + 1 || 99) - (PORADIE.indexOf(b.sada) + 1 || 99));
fs.writeFileSync(path.join(ciel, 'beh.json'), JSON.stringify({
  id: idBehu, datum: new Date().toISOString(), udalost, odkaz, sady,
}, null, 2));

// ---------- 2. len posledných MAX_BEHOV ----------
const vsetky = fs.readdirSync(behy).filter(d => fs.existsSync(path.join(behy, d, 'beh.json'))).sort().reverse();
for (const stary of vsetky.slice(MAX_BEHOV)) fs.rmSync(path.join(behy, stary), { recursive: true, force: true });

// ---------- 3. index.html ----------
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const datum = iso => new Date(iso).toLocaleString('sk-SK', { timeZone: 'Europe/Bratislava', dateStyle: 'medium', timeStyle: 'short' });
const trvanie = s => s == null ? '' : s >= 60 ? `${Math.floor(s / 60)} min` : `${s} s`;
const UDALOST = { schedule: 'týždenný', workflow_dispatch: 'ručný' };

const karta = (beh, s) => {
  const zle = (s.nepresli ?? 0) > 0;
  const pady = (s.pady ?? []).slice(0, 15);
  return `<a class="sada ${zle ? 'zle' : 'dobre'}" href="behy/${esc(beh.id)}/${esc(s.sada)}/">
    <b>${esc(s.sada)}</b>
    <span>${zle ? '✘' : '✔'} ${s.presli ?? '?'}/${s.spolu ?? '?'} prešlo${zle ? ` · <strong>${s.nepresli} neprešlo</strong>` : ''}${s.zname ? ` · ${s.zname} známe` : ''}</span>
    <small>${trvanie(s.trvanie)}</small>
  </a>${pady.length ? `<details><summary>Neprešli (${s.nepresli})</summary><ul>${pady.map(p =>
    `<li><b>${esc(p.test)}</b><br>${esc(p.dovod)}</li>`).join('')}${(s.nepresli ?? 0) > pady.length ? `<li>… a ďalšie v reporte</li>` : ''}</ul></details>` : ''}`;
};

const zoznam = fs.readdirSync(behy).sort().reverse().map(d => citaj(path.join(behy, d, 'beh.json'))).filter(Boolean);
const html = `<!DOCTYPE html>
<html lang="sk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Testy poistenie.sk – výsledky</title>
<style>
  body { font-family: Calibri, "Segoe UI", Arial, sans-serif; margin: 0; background: #f4f6f4; color: #222; font-size: 15px; }
  header { background: #217346; color: #fff; padding: 12px 16px; }
  header h1 { margin: 0; font-size: 19px; }
  header p { margin: 4px 0 0; opacity: .85; font-size: 13px; }
  main { max-width: 900px; margin: 0 auto; padding: 12px; }
  .beh { background: #fff; border: 1px solid #dcdcdc; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px; }
  .beh h2 { font-size: 15px; margin: 0 0 8px; display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
  .beh h2 a { font-weight: normal; font-size: 13px; }
  .sada { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; padding: 8px 10px; border-radius: 6px; margin-top: 6px;
          text-decoration: none; color: inherit; border-left: 5px solid; }
  .sada b { min-width: 95px; }
  .sada small { color: #666; margin-left: auto; }
  .dobre { background: #eaf6ec; border-color: #2e9e4f; }
  .zle { background: #fdecee; border-color: #c62828; }
  details { margin: 2px 0 4px 16px; font-size: 13px; }
  details ul { margin: 4px 0; padding-left: 18px; }
  details li { margin-bottom: 4px; }
  .prazdne { color: #666; }
</style>
</head>
<body>
<header>
  <h1>Testy poistenie.sk – výsledky</h1>
  <p>Každý pondelok v noci + ručné spustenia (GitHub Actions). Klikni na sadu = celý report so snímkami pádov.</p>
</header>
<main>
${zoznam.length ? zoznam.map(beh => `<section class="beh">
  <h2><span>${esc(datum(beh.datum))} · ${esc(UDALOST[beh.udalost] ?? beh.udalost)}</span>${beh.odkaz ? `<a href="${esc(beh.odkaz)}">beh na GitHube</a>` : ''}</h2>
  ${beh.sady.length ? beh.sady.map(s => karta(beh, s)).join('\n') : '<p class="prazdne">Žiadny report (testy sa nespustili).</p>'}
</section>`).join('\n') : '<p class="prazdne">Zatiaľ žiadne behy.</p>'}
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(web, 'index.html'), html);
fs.writeFileSync(path.join(web, '.nojekyll'), '');
console.log(`Web: ${zoznam.length} behov, nový beh ${idBehu} (${sady.map(s => s.sada).join(', ') || 'bez reportov'})`);
