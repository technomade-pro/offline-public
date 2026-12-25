// Fabrique app/src/main/assets/www/medicaments-en.js à partir de content/medicaments-en.json (traductions relues à la main)
// et de medicaments.js, qui n'est pas modifié. À relancer après tools/build-medicaments.mjs :
// node tools/build-medicaments-en.mjs
// Les textes de la base sans traduction sont listés : ils restent en français dans l'application.
// Dosages : chaque nombre est remplacé par « # » dans la clé et dans la traduction, l'application remet les nombres d'origine.
import { readFileSync, writeFileSync } from 'node:fs';

const www = new URL('../app/src/main/assets/www/', import.meta.url);
const T = JSON.parse(readFileSync(new URL('../content/medicaments-en.json', import.meta.url), 'utf8'));
const w = {};
new Function('window', readFileSync(new URL('medicaments.js', www), 'utf8'))(w);

const utiles = { formes: new Set(), voies: new Set(), conditions: new Set(), dosages: new Set(), substances: new Set() };
for (const [, forme, voies, substances, conditions] of w.MEDICAMENTS) {
  if (forme) utiles.formes.add(forme);
  for (const v of voies.split(', ')) if (v) utiles.voies.add(v);
  for (const c of conditions.split(' ; ')) if (c) utiles.conditions.add(c);
  for (const s of substances.split(' ; ')) {
    const nom = s.replace(/\s+\d.*$/, '');
    if (nom) utiles.substances.add(nom);
    if (nom !== s) utiles.dosages.add(s.slice(nom.length).replace(/\d+/g, '#'));
  }
}
const relire = new Set(T.aRelire), sortie = {}, manquants = [];
for (const [genre, textes] of Object.entries(utiles)) {
  sortie[genre] = {};
  for (const x of [...textes].sort()) {
    const en = T[genre][x];
    // Identique en anglais : rien à écrire. Pour un dosage, seuls ceux qui contiennent des mots ou une virgule sont attendus.
    if (en !== undefined) { if (en !== x) sortie[genre][x] = en; }
    else if (genre === 'dosages' ? /[a-zà-ÿ]{5}|#,#|U\.?[Il]/i.test(x) : !relire.has(x)) manquants.push(`${genre} : ${x}`);
  }
}
const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
sortie.date = w.MEDICAMENTS_DATE.replace(/^\S+/, m => MOIS[mois.indexOf(m)] || m);
writeFileSync(new URL('medicaments-en.js', www),
  `// Généré par tools/build-medicaments-en.mjs. Ne pas modifier : corriger content/medicaments-en.json.\nwindow.MEDICAMENTS_EN = ${JSON.stringify(sortie)};\n`);
for (const [g, o] of Object.entries(sortie)) if (g !== 'date') console.log(`${g} : ${Object.keys(o).length} traductions pour ${utiles[g].size} textes`);
console.log(manquants.length ? `Sans traduction :\n${manquants.join('\n')}` : 'Tout a sa traduction, sauf la liste à relire.');
