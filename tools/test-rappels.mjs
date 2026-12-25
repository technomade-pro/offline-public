// Titres des rappels alimentaires (RappelConso) : node tools/test-rappels.mjs [port du serveur tools/serve.mjs] [port de pilotage de Chrome]
// 1. Nom du produit, marque et référence (exemples réels relevés en décembre 2026).
// 2. Avec un port : la page Alimentation avec le nom du produit, sans ce champ, avec un relevé enregistré avant lui et après
//    une panne de réseau ; texte échappé, rien ne déborde sur le côté.
import { lireScript } from './sources-app.mjs';

const echecs = [];
const verifie = (ok, texte) => { if (!ok) echecs.push(texte); };
const source = lireScript('donnees.js');
const rappelTitre = new Function(`${source.match(/const RAPPEL_VIDE[\s\S]*?function rappelTitre[\s\S]*?\n\}\n/)[0]}; return rappelTitre;`)();
const titre = r => [r.nom || r.cat, r.marque].filter(Boolean).join(' · ');
const POISSON = "produits de la pêche et d'aquaculture";
for (const [ref, marque, cat, nom, attendu, reference] of [
  ['sachet 100g', 'netto', 'plats préparés et snacks', 'chips saveur truffe', 'Chips saveur truffe · Netto', 'sachet 100g'],
  ['1218597 mult aliment oiseau du ciel 1 kg  4047777138952', 'multifit', 'aliments pour animaux domestiques', 'multifit aliment oiseau du ciel 1 kg  4047777138952', 'Multifit aliment oiseau du ciel 1 kg', '1218597 mult aliment oiseau du ciel 1 kg  4047777138952'],
  ['poulpe à la provençale 2 parts et 4 parts', "l'autrefois", POISSON, 'poulpe à la provençale', "Poulpe à la provençale · L'autrefois", 'poulpe à la provençale 2 parts et 4 parts'],
  ['rôti de porc orloff', 'auchan', 'viandes', 'rôti de porc orloff', 'Rôti de porc orloff · Auchan', ''],
  ['manicamp', 'manicamp', 'lait et produits laitiers', 'manicamp', 'Lait et produits laitiers · Manicamp', ''],
  ['lot 12', 'sans marque', 'viandes', 'tous les produits', 'Viandes', 'lot 12'], ['dome', 'e.leclerc', 'produits sucrés', 'dome chocolat', 'Dome chocolat · e.leclerc', 'dome'],
  ['pâté¤terrine', '/', 'viandes', 'terrine', 'Terrine', 'pâté · terrine'], ['', '', 'viandes', '', 'Viandes', ''],
  // Relevé d'avant, sans nom du produit.
  ['sachet 100g', 'netto', 'plats préparés et snacks', undefined, 'Plats préparés et snacks · Netto', 'sachet 100g'],
  ['poulpe à la provençale 2 parts et 4 parts', "l'autrefois", POISSON, undefined, "Poulpe à la provençale 2 parts et 4 parts · L'autrefois", ''],
]) {
  const r = rappelTitre(ref, marque, cat, nom);
  verifie(titre(r) === attendu && r.reference === reference, `${nom} : ${titre(r)} | ${r.reference}`);
}
verifie(/&select=[^']*,include\(libelle\)'/.test(source), 'libelle : à demander par include(), pour que la requête marche encore si le champ disparaît');

const [port, debug = '9581'] = process.argv.slice(2);
if (port) {
  const { ouvrirApp, HEURE_CAPTURES } = await import('./harnais.mjs');
  for (const langue of ['', 'en']) {
    const app = await ouvrirApp({ port, debugPort: Number(debug), heure: HEURE_CAPTURES, langue });
    const page = prepare => app.js(`(async () => { const w = __w, dors = ms => new Promise(r => setTimeout(r, ms)); ${prepare}
      w.location.hash = '#/__'; await dors(50); w.location.hash = '#/observatoire?d=alim'; await dors(500);
      const l = [...w.document.querySelectorAll('.rappel')];
      return { t: l.map(x => x.querySelector('b').textContent), s: l.map(x => x.innerText), img: w.document.querySelectorAll('.rappel img').length, large: l.some(x => x.scrollWidth > x.clientWidth + 1), coupe: l.some(x => [...x.querySelectorAll('small:not(.zone)')].some(y => y.scrollWidth > y.clientWidth + 1)) }; })()`);
    const S = `const s = w.eval("store.get('obs', null)");`, G = `w.__s = s; w.eval("store.set('obs', window.__s)");`;
    let r = await page(`w.eval('obsDownload()'); await dors(2500);`);
    verifie(r.t.length === 30 && !r.large && !r.coupe && r.t.every(Boolean), `${langue || 'fr'} : page ${JSON.stringify(r).slice(0, 300)}`);
    const complet = r.t;
    // Panne : le relevé reste.
    r = await page(`w.__fetch = w.Donnees.fetch; w.Donnees.fetch = (id, l) => setTimeout(() => w.onDonnees(id, Object.fromEntries(JSON.parse(l).map(([n]) => [n, 'erreur']))), 20); w.eval('obsDownload()'); await dors(1500); w.Donnees.fetch = w.__fetch;`);
    verifie(JSON.stringify(r.t) === JSON.stringify(complet), `${langue || 'fr'} : relevé perdu après une panne`);
    // Réponse sans le champ libelle.
    r = await page(`w.__read = w.Donnees.read; w.Donnees.read = n => n === 'o_rappel.json' ? w.__read(n).replace(/, ?"libelle": ?"(?:[^"\\\\\\\\]|\\\\\\\\.)*"/g, '') : w.__read(n); w.eval('obsDownload()'); await dors(2500); w.Donnees.read = w.__read; ${S} w.__sans = s.alim.list.every(x => !x[7]);`);
    verifie(r.t.length === 30 && r.t.every(Boolean) && await app.js('__w.__sans'), `${langue || 'fr'} : sans libelle ${JSON.stringify(r).slice(0, 300)}`);
    // Relevé au format d'avant (sept valeurs), tel que le rend une sauvegarde ; texte piégé.
    r = await page(`${S} s.alim.list = JSON.parse(JSON.stringify([[Date.now(), 'sachet 100g', 'netto', 'x', 'plats préparés et snacks', 'france entière', ''], [Date.now(), '<img src=x> piège', '<img src=x>', '<img src=x>', 'viandes', '<img src=x>', '']])); ${G}`);
    verifie(r.t.length === 2 && r.img === 0 && r.t[0] === (langue ? 'Ready meals and snacks · Netto' : 'Plats préparés et snacks · Netto') && r.s[0].includes('sachet 100g'), `${langue || 'fr'} : ancien relevé ${JSON.stringify(r).slice(0, 400)}`);
    const err = await app.js('__errors.slice()');
    verifie(!err.length, `erreurs : ${err}`);
    console.log(`${langue || 'fr'} : ${complet.slice(0, 4).join(' | ')}`);
    await app.fermer();
  }
}
console.log(echecs.length ? `${echecs.join('\n')}\n${echecs.length} écarts` : 'Titres des rappels : OK');
process.exit(echecs.length ? 1 : 0);
