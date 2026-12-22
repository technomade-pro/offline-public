// ----- Chapitre Eau en fiches (2.59) -----
// Le texte du chapitre (content/fr/Water.md) n'est pas réécrit : il est découpé ici, à l'affichage, à des paragraphes repères.
// Un repère introuvable (texte modifié depuis) : eauFiches renvoie null et le chapitre s'affiche en entier, comme avant.
// tools/test-eau.mjs vérifie que chaque passage du chapitre se retrouve dans une fiche.
// Chargé avant app.js : rien ici ne s'exécute avant que app.js soit chargé.

// [clé, rubrique, titre, résumé, icône]
const EAU_FICHES = [
  ['milieu', 'trouver', 'Selon le milieu', 'Froid, mer, plage, désert', 'map'],
  ['rosee', 'trouver', 'Rosée et creux', 'Chiffons, arbres, rochers', 'drop'],
  ['plantes', 'trouver', 'Plantes, bambous et lianes', 'Sève : 24 heures au plus', 'leaf'],
  ['alambic', 'trouver', 'Alambic solaire', '0,5 à 1 litre en 24 heures', 'sun'],
  ['bouillir', 'purifier', 'Faire bouillir', '1 minute à gros bouillons, 3 au-dessus de 2 000 m', 'fire'],
  ['pastilles', 'purifier', 'Pastilles, iode, eau de Javel', 'Doses, temps d’attente', 'l-medicine-bottle'],
  ['solaire', 'purifier', 'Désinfection solaire', 'Bouteille PET, 6 h au soleil', 'sun'],
  ['maladies', 'purifier', 'Maladies de l’eau', 'Giardia, choléra, hépatite A…', 'risk'],
  ['filtrer', 'filtrer', 'Clarifier une eau trouble', 'À purifier ensuite', 'layers'],
];
const EAU_RUBRIQUES = [['trouver', 'Trouver', 'Trouver de l’eau'], ['purifier', 'Purifier', 'Purifier'], ['filtrer', 'Filtrer', 'Filtrer']];
// Début du premier paragraphe de chaque partie, dans l'ordre du chapitre ; chaque partie va jusqu'à la suivante.
const EAU_REPERES = [['milieu', ''], ['rosee', 'Une rosée abondante'], ['plantes', 'Les fourrés de bambous'], ['alambic', '### CONSTRUIRE UN ALAMBIC'],
  ['pastilles', '### PURIFIER'], ['maladies', 'Boire de l\'eau non potable'], ['filtrer', '### FILTRER']];
// Méthodes de purification qui ont leur propre fiche ; les autres restent ensemble (« pastilles »).
const EAU_METHODES = [['bouillir', '* Faites bouillir l\'eau'], ['solaire', '* Sans combustible ni produit']];
const EAU_CRYPTO = '**REMARQUE :** les seuls moyens efficaces de neutraliser Cryptosporidium';

// { clé: { texte: markdown, crypto: markdown de la remarque à rappeler, ou '' } }, ou null.
function eauFiches(md) {
  const blocs = md.replace(/\r/g, '').split(/\n{2,}/).filter(b => b.trim());
  const debuts = EAU_REPERES.map(([, r]) => r ? blocs.findIndex(b => b.startsWith(r)) : 0);
  if (debuts.some((d, i) => d < 0 || (i && d <= debuts[i - 1]))) return null;
  const parts = Object.fromEntries(EAU_REPERES.map(([k], i) => [k, blocs.slice(debuts[i], debuts[i + 1])]));
  const crypto = blocs.find(b => b.startsWith(EAU_CRYPTO));
  const liste = parts.pastilles.findIndex(b => EAU_METHODES.every(([, r]) => `\n${b}`.includes(`\n${r}`)));
  if (!crypto || !parts.maladies.includes(crypto) || liste < 0) return null;
  const methodes = parts.pastilles[liste].split(/\n(?=\* )/);
  const fiche = m => (EAU_METHODES.find(([, r]) => m.startsWith(r)) || ['pastilles'])[0];
  EAU_METHODES.forEach(([k]) => { parts[k] = methodes.filter(m => fiche(m) === k).map(m => m.replace(/^\* /, '')); });
  parts.pastilles = parts.pastilles.map((b, i) => i === liste ? methodes.filter(m => fiche(m) === 'pastilles').join('\n') : b);
  const rappel = ['bouillir', 'pastilles', 'solaire'];
  return Object.fromEntries(Object.entries(parts).map(([k, bs]) =>
    [k, { texte: bs.filter(b => !b.startsWith('### ')).join('\n\n'), crypto: rappel.includes(k) ? crypto : '' }]));
}
const eauAvis = (titre, html) => `<div class="eau-avis" role="note">${icon('info')}<div><b>${titre}</b>${html}</div></div>`;
// Accueil du chapitre : filtres, avis, fiches par rubrique, chapitre entier.
let eauFiltre = 'tout', eauHaut = 0;
function eauAccueil() {
  const rubriques = EAU_RUBRIQUES.filter(([k]) => eauFiltre === 'tout' || eauFiltre === k);
  return `${chipGroup('Filtrer les fiches', [['tout', 'Tout'], ...EAU_RUBRIQUES].map(([k, l]) => chip(l, { on: k === eauFiltre, data: { eau: k } })))}
    ${eauAvis('Purifiez l’eau avant de la boire', '<p>Eau de mer, urine, sang, alcool : ne remplacent pas l’eau</p>')}
    ${rubriques.map(([k, , titre]) => `<h2 class="wx-h">${titre}</h2><div class="plist">${EAU_FICHES.filter(f => f[1] === k).map(([cle, , title, sub, ic]) =>
      listRow({ title, sub, ic, href: `#/c/Water?f=${cle}` })).join('')}</div>`).join('')}
    <div class="plist eau-tout">${listRow({ title: 'Tout le chapitre', sub: 'Texte complet, inchangé', ic: 'book', href: '#/c/Water?f=tout' })}</div>`;
}
function eauFicheHtml(f, ctx) {
  return `<div class="eau-t">${MD.render(f.texte, ctx)}</div>${f.crypto ? eauAvis('Cryptosporidium', MD.render(f.crypto, ctx)) : ''}`;
}
function eauWire(rendre) {
  document.querySelectorAll('[data-eau]').forEach(b => b.onclick = () => { eauFiltre = b.dataset.eau; eauHaut = 0; rendre(); });
  document.querySelectorAll('#content .plist a').forEach(a => a.addEventListener('click', () => { eauHaut = window.scrollY; }));
}
