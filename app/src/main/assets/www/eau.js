// ----- Chapitre Eau en fiches (2.59) -----
// Le texte du chapitre (content/fr/Water.md et content/en/Water.md) n'est pas réécrit : il est découpé ici, à l'affichage, à des paragraphes repères.
// Un repère introuvable (texte modifié depuis) : eauFiches renvoie null et le chapitre s'affiche en entier, comme avant.
// tools/test-eau.mjs vérifie que chaque passage du chapitre se retrouve dans une fiche.
// Chargé avant app.js : rien ici ne s'exécute avant que app.js soit chargé.

// [clé, rubrique, titre, résumé, icône]
const EAU_FICHES = [
  ['milieu', 'trouver', t('Selon le milieu'), t('Froid, mer, plage, désert'), 'map'],
  ['rosee', 'trouver', t('Rosée et creux'), t('Chiffons, arbres, rochers'), 'drop'],
  ['plantes', 'trouver', t('Plantes, bambous et lianes'), t('Sève : 24 heures au plus'), 'leaf'],
  ['alambic', 'trouver', t('Alambic solaire'), t('0,5 à 1 litre en 24 heures'), 'sun'],
  ['bouillir', 'purifier', t('Faire bouillir'), t('1 minute à gros bouillons, 3 au-dessus de 2 000 m'), 'fire'],
  ['pastilles', 'purifier', t('Pastilles, iode, eau de Javel'), t('Doses, temps d’attente'), 'l-medicine-bottle'],
  ['solaire', 'purifier', t('Désinfection solaire'), t('Bouteille PET, 6 h au soleil'), 'sun'],
  ['maladies', 'purifier', t('Maladies de l’eau'), t('Giardia, choléra, hépatite A…'), 'risk'],
  ['filtrer', 'filtrer', t('Clarifier une eau trouble'), t('À purifier ensuite'), 'layers'],
];
const EAU_RUBRIQUES = [['trouver', t('Trouver'), t('Trouver de l’eau')], ['purifier', t('Purifier'), t('Purifier')], ['filtrer', t('Filtrer'), t('Filtrer')]];
// Repères du texte français et du texte anglais.
const EAU_LANGUES = [{
  // Début du premier paragraphe de chaque partie, dans l'ordre du chapitre ; chaque partie va jusqu'à la suivante.
  reperes: [['milieu', ''], ['rosee', 'Une rosée abondante'], ['plantes', 'Les fourrés de bambous'], ['alambic', '### CONSTRUIRE UN ALAMBIC'],
    ['pastilles', '### PURIFIER'], ['maladies', 'Boire de l\'eau non potable'], ['filtrer', '### FILTRER']],
  // Méthodes de purification qui ont leur propre fiche ; les autres restent ensemble (« pastilles »).
  methodes: [['bouillir', '* Faites bouillir l\'eau'], ['solaire', '* Sans combustible ni produit']],
  crypto: '**REMARQUE :** les seuls moyens efficaces de neutraliser Cryptosporidium',
}, {
  reperes: [['milieu', ''], ['rosee', 'Heavy dew can provide'], ['plantes', 'Green bamboo thickets'], ['alambic', '### BUILDING A SOLAR STILL'],
    ['pastilles', '### PURIFYING WATER'], ['maladies', 'Drinking water that'], ['filtrer', '### FILTERING WATER']],
  methodes: [['bouillir', '* Boil the water'], ['solaire', '* Without fuel or chemicals']],
  crypto: '**NOTE:** the only effective ways to neutralise Cryptosporidium',
}];

// { clé: { texte: markdown, crypto: markdown de la remarque à rappeler, ou '' } }, ou null.
const eauFiches = md => EAU_LANGUES.reduce((trouve, l) => trouve || eauDecoupe(md, l), null);
function eauDecoupe(md, { reperes, methodes: seules, crypto: debutCrypto }) {
  const blocs = md.replace(/\r/g, '').split(/\n{2,}/).filter(b => b.trim());
  const debuts = reperes.map(([, r]) => r ? blocs.findIndex(b => b.startsWith(r)) : 0);
  if (debuts.some((d, i) => d < 0 || (i && d <= debuts[i - 1]))) return null;
  const parts = Object.fromEntries(reperes.map(([k], i) => [k, blocs.slice(debuts[i], debuts[i + 1])]));
  const crypto = blocs.find(b => b.startsWith(debutCrypto));
  const liste = parts.pastilles.findIndex(b => seules.every(([, r]) => `\n${b}`.includes(`\n${r}`)));
  if (!crypto || !parts.maladies.includes(crypto) || liste < 0) return null;
  const methodes = parts.pastilles[liste].split(/\n(?=\* )/);
  const fiche = m => (seules.find(([, r]) => m.startsWith(r)) || ['pastilles'])[0];
  seules.forEach(([k]) => { parts[k] = methodes.filter(m => fiche(m) === k).map(m => m.replace(/^\* /, '')); });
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
  return `${chipGroup(t('Filtrer les fiches'), [['tout', t('Tout')], ...EAU_RUBRIQUES].map(([k, l]) => chip(l, { on: k === eauFiltre, data: { eau: k } })))}
    ${eauAvis(t('Purifiez l’eau avant de la boire'), `<p>${t('Eau de mer, urine, sang, alcool : ne remplacent pas l’eau')}</p>`)}
    ${rubriques.map(([k, , titre]) => `<h2 class="wx-h">${titre}</h2><div class="plist">${EAU_FICHES.filter(f => f[1] === k).map(([cle, , title, sub, ic]) =>
      listRow({ title, sub, ic, href: `#/c/Water?f=${cle}` })).join('')}</div>`).join('')}
    <div class="plist eau-tout">${listRow({ title: t('Tout le chapitre'), sub: t('Texte complet, inchangé'), ic: 'book', href: '#/c/Water?f=tout' })}</div>`;
}
function eauFicheHtml(f, ctx) {
  return `<div class="eau-t">${MD.render(f.texte, ctx)}</div>${f.crypto ? eauAvis('Cryptosporidium', MD.render(f.crypto, ctx)) : ''}`;
}
function eauWire(rendre) {
  document.querySelectorAll('[data-eau]').forEach(b => b.onclick = () => { eauFiltre = b.dataset.eau; eauHaut = 0; rendre(); });
  document.querySelectorAll('#content .plist a').forEach(a => a.addEventListener('click', () => { eauHaut = window.scrollY; }));
}
