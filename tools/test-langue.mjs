// Contrôle de la traduction (www/langue.js, www/langue-en.js), lu dans le code :
// node tools/test-langue.mjs [port du serveur tools/serve.mjs] [port de pilotage de Chrome, 9339 par défaut]
// 1. Chaque texte écrit dans un appel à t() a sa paire anglaise ; chaque texte fixe de index.html aussi.
// 2. Une paire garde les mêmes repères {…}, le même nombre de formes « | » et les mêmes chiffres que le français.
// 3. Chaque paire sert encore : son texte français existe dans le code.
// 4. Aucun bloc qui appelle t() n'a de variable locale nommée t (elle cacherait la fonction : page en erreur).
// Avec un port : ouvre aussi en anglais les écrans traduits et liste les textes demandés à t() sans paire, y compris ceux
// qui viennent de tableaux (noms d'outils, rubriques, lieux), invisibles à la lecture du code.
import { readFileSync } from 'node:fs';
import { lireScript, scriptsPage } from './sources-app.mjs';

const EN = new Function(`${lireScript('langue-en.js')}; return TEXTES_EN;`)();
const connu = s => Object.prototype.hasOwnProperty.call(EN, s);
const sources = Object.fromEntries(scriptsPage().filter(f => !/^(langue|langue-en|medicaments(-en)?|termes-medicaux(-en)?)\.js$/.test(f)).map(f => [f, lireScript(f)]));
const html = lireScript('index.html');
const echecs = [];
// Catégories des encyclopédies : affichées par t(), écrites dans l'index des articles.
const categories = JSON.parse(readFileSync(new URL('../content/med/index.json', import.meta.url), 'utf8')).cats.map(c => c[0]);
for (const c of categories) if (!connu(c)) echecs.push(`catégorie sans traduction : ${c}`);

// ---------- 1. Textes passés à t() ----------
const CHAINE = /'((?:[^'\\\n]|\\.)*)'/g;
const valeur = brut => new Function(`return '${brut}'`)();
// Premier argument d'un appel qui commence à la position i, jusqu'à sa virgule ou sa parenthèse fermante.
function argument(s, i) {
  for (let p = 0, k = i; k < s.length; k++) {
    const c = s[k];
    if (c === "'") { for (k++; s[k] !== "'"; k++) if (s[k] === '\\') k++; continue; }
    if ('([{'.includes(c)) p++;
    else if (')]}'.includes(c)) { if (!p) return s.slice(i, k); p--; }
    else if (c === ',' && !p) return s.slice(i, k);
  }
  return '';
}
let appels = 0;
const sansCommentaires = s => s.replace(/^\s*\/\/.*$/gm, l => ' '.repeat(l.length));
for (const [f, brut] of Object.entries(sources)) {
  const s = sansCommentaires(brut);
  for (const m of s.matchAll(/(?<![\w$.])t\(/g)) {
    const arg = argument(s, m.index + 2);
    // Dans un choix (a === 'x' ? 'A' : 'B'), le texte comparé n'est pas affiché.
    const textes = [...arg.replace(/[!=]==? *'(?:[^'\\]|\\.)*'/g, '').matchAll(CHAINE)].map(x => valeur(x[1])).filter(Boolean);
    appels++;
    for (const x of textes) if (!connu(x)) echecs.push(`${f}:${s.slice(0, m.index).split('\n').length} sans traduction : ${x}`);
  }
}
const corps = html.slice(html.indexOf('<body')).replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, '');
const fixes = [...corps.matchAll(/ (?:aria-label|placeholder)="([^"]+)"/g), ...corps.matchAll(/class="nav-l">([^<]+)</g), ...corps.matchAll(/class="dash-h"[^>]*><b>([^<]+)</g), ...corps.matchAll(/id="reset"[^>]*>([^<]+)</g)].map(m => m[1]);
for (const x of new Set(fixes)) if (!connu(x)) echecs.push(`index.html sans traduction : ${x}`);

// ---------- 2. Paires cohérentes ----------
const reperes = s => [...new Set(s.match(/\{\w+\}/g) || [])].sort().join(' ');
const chiffres = s => (s.match(/\d+/g) || []).sort().join(' ');
for (const [fr, en] of Object.entries(EN)) {
  // {h}:00 : seule forme d'heure où l'anglais ajoute des chiffres.
  if (reperes(fr) !== reperes(en)) echecs.push(`repères différents : ${fr} → ${en}`);
  // Le 15 (SAMU) n'est donné qu'en français, le 112 dans les deux langues.
  if (fr !== '{h} h' && fr !== 'En cas d’urgence, appelez le 15 ou le 112.' && chiffres(fr) !== chiffres(en)) echecs.push(`chiffres différents : ${fr} → ${en}`);
  if (fr.split('|').length !== en.split('|').length) echecs.push(`formes singulier et pluriel différentes : ${fr} → ${en}`);
  if (!en.trim()) echecs.push(`traduction vide : ${fr}`);
}

// ---------- 3. Paires qui ne servent plus ----------
// « §ciel » : noms d'étoiles et de constellations de ciel.js, ajoutés par nomCiel().
const tout = Object.values(sources).join('\n').replace(/\\x27|\\'/g, "'").replace(/\\u00a0/g, '\u00a0') + html + categories.join('\n');
for (const fr of Object.keys(EN)) if (!tout.replaceAll('\u2005', ' ').includes(fr.replace('§ciel', ''))) echecs.push(`paire inutile, texte absent du code : ${fr}`);

// ---------- 4. Fonction t() cachée ----------
// Blocs du premier niveau : d'une ligne sans retrait à la suivante.
for (const [f, brut] of Object.entries(sources)) {
  const lignes = sansCommentaires(brut).split('\n');
  for (let i = 0; i < lignes.length;) {
    let j = i + 1;
    while (j < lignes.length && !/^[^\s})\]`]/.test(lignes[j])) j++;
    const bloc = lignes.slice(i, j).join('\n');
    if (/(?<![\w$.])t\(/.test(bloc) && /(?<![\w$.])t\s*=>|\b(?:const|let|var)\s+(?:[^=;\n]*,\s*)?t\s*[=,;]|\b(?:const|let|var)\s+[[{][^=\n]*\bt\b[^=\n]*[\]}]\s*=|\bof\b.*\bconst t\b|\b(?:const|let) t of\b|[([,]\s*t\s*[,\])][^()\n]{0,60}\)?\s*=>/.test(bloc)) {
      echecs.push(`${f}:${i + 1} variable locale t dans un bloc qui appelle t()`);
    }
    i = j;
  }
}

// ---------- Écrans ouverts en anglais ----------
const [port, debugPort = '9339'] = process.argv.slice(2);
if (port) {
  const { ouvrirApp, HEURE_AUDIT } = await import('./harnais.mjs');
  const { js, fermer } = await ouvrirApp({ port, debugPort: Number(debugPort), heure: HEURE_AUDIT, langue: 'en' });
  const r = await js(`(async () => { const w = __w;
    // Page affichée, puis une attente fixe : un texte demandé plus tard, sans traduction, doit être vu aussi.
    for (const p of [...w.eval('PAGES_EN'), '/']) { await H.va('#/__'); await H.va('#' + p); await H.attend(H.plein, 'texte de la page ' + p); await H.pause(300); }
    w.eval('toolEntries().forEach(x => t(x[2])); shortcuts().forEach(x => t(x[2])); openStatePanel(); wifiInfo(null, true)');
    await H.pause(200);
    return { langue: w.document.documentElement.lang, manque: [...w.eval('textesManquants')], erreurs: __errors.slice() }; })()`);
  await fermer();
  if (r.langue !== 'en') echecs.push('application non ouverte en anglais');
  echecs.push(...r.manque.map(x => `demandé à l'écran sans traduction : ${x}`), ...r.erreurs.map(x => `erreur JavaScript en anglais : ${x}`));
}

// Un contrôle qui ne trouve rien à contrôler est un échec.
if (appels < 100 || fixes.length < 15) echecs.push(`Trop peu de textes lus (${appels} appels, ${fixes.length} textes fixes) : contrôle à adapter`);
console.log(`${Object.keys(EN).length} paires, ${appels} appels à t(), ${new Set(fixes).size} textes fixes${port ? ', écrans ouverts en anglais' : ''}`);
console.log(echecs.length ? `ÉCHEC\n  ${[...new Set(echecs)].join('\n  ')}` : 'OK');
process.exit(echecs.length ? 1 : 0);
