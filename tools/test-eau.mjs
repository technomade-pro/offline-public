// Chapitre Eau découpé en fiches (app/src/main/assets/www/eau.js) : rien ne doit se perdre.
// node tools/test-eau.mjs
// Vérifie, sur le texte de content/fr/Water.md, que chaque passage (paragraphe, puce, ligne de tableau, figure,
// avertissement, dose) se retrouve mot pour mot dans au moins une fiche, que chaque avertissement reste avec le passage
// qu'il accompagne, et que les liens vers les figures mènent à une figure de la même fiche.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const racine = new URL('..', import.meta.url);
const lire = f => readFileSync(new URL(f, racine), 'utf8');
const md = lire('content/fr/Water.md');
const { eauFiches, EAU_FICHES } = runInNewContext(`${lire('app/src/main/assets/www/eau.js')}\n;({ eauFiches, EAU_FICHES })`, {});

const echecs = [];
const verifie = (nom, ok) => { if (!ok) echecs.push(nom); };
const fiches = eauFiches(md);
if (!fiches) { console.error('Repères introuvables dans Water.md : le chapitre s\'afficherait en entier.'); process.exit(1); }

const cles = EAU_FICHES.map(([k]) => k);
verifie('une fiche affichée pour chaque partie', JSON.stringify([...cles].sort()) === JSON.stringify(Object.keys(fiches).sort()));
const textes = Object.values(fiches).map(f => `${f.texte}\n\n${f.crypto}`);
const present = p => textes.some(t => t.includes(p));

// 1. Chaque ligne du chapitre, hors titres de partie et séparateurs de tableau.
const lignes = md.replace(/\r/g, '').split('\n').filter(l => l.trim() && l.trim() !== '>' && !l.startsWith('### ') && !/^[-| ]+$/.test(l));
lignes.forEach(l => verifie(`ligne absente : ${l.slice(0, 90)}`, present(l.replace(/^\* /, ''))));

// 2. Même nombre de passages : rien en trop, rien d'inventé.
const connues = new Set(lignes.map(l => l.replace(/^\* /, '').trim()));
textes.flatMap(t => t.split('\n')).filter(l => l.trim() && l.trim() !== '>' && !/^[-| ]+$/.test(l))
  .forEach(l => verifie(`ligne étrangère au chapitre : ${l.slice(0, 90)}`, connues.has(l.replace(/^\* /, '').trim())));

// 3. Doses et mesures : tous les nombres du chapitre.
const nombres = [...new Set(md.replace(/\]\([^)]*\)|<a[^>]*>/g, '').match(/\d+(?:[,.]\d+)?(?:\s(?:%|°C|gouttes|minutes?|heures|jours|litres?|mètres|centimètres))?/g))];
nombres.forEach(n => verifie(`mesure absente : ${n}`, present(n)));

// 4. Avertissements et remarques : dans la même fiche que le passage qui les précède (et le tableau qui suit, pour les liquides dangereux).
const blocs = md.replace(/\r/g, '').split(/\n{2,}/).filter(b => b.trim());
const figure = b => /^(<a name|\*\*Figure)/.test(b);
let avis = 0;
blocs.forEach((b, i) => {
  if (!/^> \*\*ATTENTION|^\*\*REMARQUE/.test(b)) return;
  avis++;
  let j = i - 1;
  while (figure(blocs[j])) j--;
  if (!blocs[j].startsWith('### ')) verifie(`avertissement séparé de son passage : ${b.slice(0, 70)}`, textes.some(t => t.includes(b) && t.includes(blocs[j]) && t.indexOf(blocs[j]) < t.indexOf(b)));
  if (b.includes('liquides dangereux suivants')) verifie('tableau des liquides dangereux séparé de son avertissement', textes.some(t => t.includes(`${b}\n\n${blocs[i + 1]}`)));
});
verifie('avertissements trouvés', avis >= 8);

// 5. Cryptosporidium rappelé avec l'ébullition, les produits chimiques et le soleil ; permanganate toujours « à confirmer ».
const crypto = blocs.find(b => b.includes('neutraliser Cryptosporidium'));
['bouillir', 'pastilles', 'solaire'].forEach(k => verifie(`Cryptosporidium absent de « ${k} »`, fiches[k].crypto === crypto));
verifie('Cryptosporidium absent des maladies', fiches.maladies.texte.includes(crypto));
verifie('iode et Javel dans « pastilles »', /teinture d'iode/.test(fiches.pastilles.texte) && /eau de Javel/.test(fiches.pastilles.texte));
verifie('permanganate sans « (à confirmer) »', fiches.pastilles.texte.split('\n').some(l => l.includes('permanganate de potassium') && l.endsWith('*(à confirmer)*')));

// 6. Liens vers les figures : la figure est dans la même fiche.
textes.forEach((t, i) => [...t.matchAll(/\]\(#(fig[\d-]+)\)/g)].forEach(([, a]) => verifie(`figure ${a} hors de la fiche « ${Object.keys(fiches)[i]} »`, t.includes(`<a name="${a}">`))));

if (echecs.length) { console.error(`${echecs.length} échec(s) :\n${echecs.map(e => `- ${e}`).join('\n')}`); process.exit(1); }
console.log(`Eau : ${lignes.length} lignes, ${nombres.length} mesures, ${avis} avertissements retrouvés dans ${cles.length} fiches.`);
