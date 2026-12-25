// Compare toutes les pages avant et après une modification qui ne doit rien changer à l'affichage (découpage de app.js).
// node tools/comparer-pages.mjs relever <fichier.json> [port du serveur] [port de pilotage de Chrome]
// node tools/comparer-pages.mjs comparer <avant.json> <après.json>
// Relève le titre et le HTML de chaque page, à heure fixe. L'horloge avance pendant le relevé : une page qui dessine
// l'heure exacte (Soleil et lune) peut différer d'une décimale, d'où la liste des écarts à lire.
import { readFileSync, writeFileSync } from 'node:fs';

const [action, a, b, c] = process.argv.slice(2);
if (action === 'relever' && a) {
  const { ouvrirApp, HEURE_AUDIT } = await import('./harnais.mjs');
  const { js, fermer } = await ouvrirApp({ port: b || '8377', debugPort: Number(c) || 9338, heure: HEURE_AUDIT });
  const routes = await js(`[...Object.keys(__w.eval('TOOLS')).map(k => '#' + k), ...Object.keys(__w.eval('TITLE')).map(k => '#/c/' + k),
    '#/', '#/?q=eau', '#/manuel', '#/boussole', '#/carte', '#/meteo', '#/applis', '#/note?id=n1', '#/note?id=new', '#/trace?id=k1', '#/aller?lat=47.39&lon=0.69&n=Test']`);
  const pages = {};
  for (const r of routes) {
    pages[r] = await js(`(async () => { const w = __w, d = w.document; d.querySelectorAll('.modal').forEach(m => m.remove());
      w.location.hash = '#/__'; await new Promise(r => setTimeout(r, 30)); w.location.hash = ${JSON.stringify(r)}; await new Promise(r => setTimeout(r, 250));
      return ['#title', '#toc', '#results', '#content'].map(s => (d.querySelector(s) || {}).innerHTML || '').join('\\n'); })()`);
  }
  const erreurs = await js('__errors.slice()');
  await fermer();
  writeFileSync(a, JSON.stringify({ pages, erreurs }));
  console.log(`${routes.length} pages relevées, erreurs au chargement : ${erreurs.length ? erreurs.join(' ; ') : 'aucune'}`);
  process.exit(erreurs.length || routes.length < 100 ? 1 : 0);
} else if (action === 'comparer' && b) {
  const x = JSON.parse(readFileSync(a, 'utf8')).pages, y = JSON.parse(readFileSync(b, 'utf8')).pages;
  const noms = [...new Set([...Object.keys(x), ...Object.keys(y)])], ecarts = noms.filter(r => x[r] !== y[r]);
  for (const r of ecarts) {
    if (x[r] == null || y[r] == null) { console.log(`${r} : page absente ${x[r] == null ? 'avant' : 'après'}`); continue; }
    let i = 0;
    while (x[r][i] === y[r][i]) i++;
    console.log(`${r}\n  avant : …${x[r].slice(Math.max(0, i - 60), i + 60).replace(/\s+/g, ' ')}…\n  après : …${y[r].slice(Math.max(0, i - 60), i + 60).replace(/\s+/g, ' ')}…`);
  }
  console.log(`${noms.length} pages comparées, ${ecarts.length} différente(s)`);
  process.exit(ecarts.length ? 1 : 0);
} else {
  console.error('Usage : comparer-pages.mjs relever <fichier.json> [port] [port Chrome] | comparer <avant.json> <après.json>');
  process.exit(2);
}
