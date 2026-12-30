// Met en scripts les textes lus par l'app, sans réseau ni accès fichier (file:// bloque fetch) :
// - content.js : version, chargé toujours ;
// - content-fr.js : fiches de survie de content/fr, articles de content/med et leur index ;
// - content-en.js : les mêmes en anglais (content/en, content/med-en) ; une fiche pas encore traduite ou un article sans
//   équivalent anglais y est en français.
// index.html ne charge que le fichier de la langue choisie.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { codeApp, lireScript, modulesPage, scriptsPage } from './sources-app.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'content', 'fr');
const srcEn = join(root, 'content', 'en');
const med = join(root, 'content', 'med');
const medEn = join(root, 'content', 'med-en');
const www = join(root, 'app', 'src', 'main', 'assets', 'www');
const out = join(www, 'content.js');

const content = {};
// Les copies « …_Conflict.md » de la synchronisation de fichiers ne sont pas des fiches.
for (const f of readdirSync(src).filter(f => f.endsWith('.md') && !f.includes('_Conflict')).sort()) {
  content[f.slice(0, -3)] = readFileSync(join(src, f), 'utf8');
}
const fiches = Object.keys(content), chapters = fiches.length;
const traduites = existsSync(srcEn) ? fiches.filter(id => existsSync(join(srcEn, id + '.md'))) : [];
const anglais = Object.fromEntries(fiches.map(id => [id, traduites.includes(id) ? readFileSync(join(srcEn, id + '.md'), 'utf8') : content[id]]));

let index = { cats: [], art: {} };
if (existsSync(join(med, 'index.json'))) {
  index = JSON.parse(readFileSync(join(med, 'index.json'), 'utf8'));
  for (const id of Object.keys(index.art)) content[id] = readFileSync(join(med, id + '.md'), 'utf8');
}
// Articles anglais : mêmes identifiants et mêmes catégories. « nom » garde le titre français (base de médicaments).
const indexEn = { cats: index.cats, art: {} };
const artEn = existsSync(join(medEn, 'index.json')) ? JSON.parse(readFileSync(join(medEn, 'index.json'), 'utf8')).art : {};
// Notes d'Offline : consignes officielles françaises, avec leurs sources, affichées à part du texte de Wikipédia.
const { notes } = JSON.parse(readFileSync(join(root, 'content', 'notes-en.json'), 'utf8'));
for (const id of Object.keys(notes)) if (!index.art[id]) throw new Error(`Note pour un article absent : ${id}`);
for (const [id, a] of Object.entries(index.art)) {
  const e = artEn[id];
  if (e && !e.absent) { indexEn.art[id] = { ...e, nom: a.t, ...(notes[id] ? { note: notes[id] } : {}) }; anglais[id] = readFileSync(join(medEn, id + '.md'), 'utf8'); }
  else { indexEn.art[id] = { ...a, t: `${a.t} (in French)`, nom: a.t, k: [], fr: true }; anglais[id] = content[id]; }
}
// Chaque outil du menu Outils doit avoir sa partie « ### <libellé> » dans le mode d'emploi (bouton ?).
const appJs = codeApp();
// Erreur de syntaxe dans un fichier : toute l'app serait vide, on s'arrête tout de suite.
// Un module est en mode strict ; import et export y sont aussi refusés ici (index.html, ancienne adresse).
for (const f of scriptsPage()) {
  try { new Function((modulesPage().includes(f) ? '"use strict";' : '') + lireScript(f)); } catch (e) { throw new Error(`Erreur de syntaxe dans ${f} : ${e.message}`); }
}
const list = appJs.slice(appJs.indexOf('const TOOL_LIST'), appJs.indexOf('];', appJs.indexOf('const TOOL_LIST')));
const labels = [...list.matchAll(/\['#\/[^']+', '[^']+', (?:'((?:[^'\\]|\\.)*)'|(\w+))\]/g)]
  .map(m => m[1] != null ? m[1].replace(/\\'/g, "'") : (appJs.match(new RegExp(`const ${m[2]} = '([^']+)'`)) || [])[1]);
// Un contrôle qui ne trouve rien à contrôler ne protège plus de rien : arrêt.
if (!labels.length) throw new Error('TOOL_LIST introuvable : contrôle du mode d\'emploi impossible');
const heads = new Set((content.Guide || '').split('\n').filter(l => /^#{2,3} /.test(l)).map(l => l.replace(/^#+ /, '').trim()));
const missing = labels.filter(l => !heads.has(l));
if (missing.length) console.warn(`Mode d'emploi : outils sans partie dans Guide.md : ${missing.join(', ')}`);

// Chaque application conseillée (APPS) doit être déclarée dans <queries> du manifeste, sinon Android 11 et plus
// la cache à Offline, qui la croit absente même installée (oubli de la version 1.28).
const manifest = readFileSync(join(root, 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
const appsBlock = appJs.slice(appJs.indexOf('const APPS = ['), appJs.indexOf('];', appJs.indexOf('const APPS = [')));
const pkgs = [...appsBlock.matchAll(/'([a-z][\w]*(?:\.[\w]+)+)'/gi)].map(m => m[1]);
if (!pkgs.length) throw new Error('APPS introuvable : contrôle du manifeste impossible');
const hidden = pkgs.filter(p => !manifest.includes(`<package android:name="${p}" />`));
if (hidden.length) throw new Error(`Applications absentes de <queries> dans AndroidManifest.xml : ${hidden.join(', ')}`);

// Version affichée en bas du menu, reprise de app/build.gradle.
const version = (readFileSync(join(root, 'app', 'build.gradle'), 'utf8').match(/versionName '([^']+)'/) || [])[1] || '';
// Numéro de version dans les fiches ({{VERSION}}, Crédits) : toujours celui de build.gradle.
for (const l of [content, anglais]) for (const k of Object.keys(l)) l[k] = l[k].replaceAll('{{VERSION}}', version);
// Titres français des fiches traduites, dans l'ordre : un lien vers une partie (?s=…) garde son titre français et mène
// en anglais au titre de même rang (renderChapter). tools/test-fiches-en.mjs vérifie que les titres se correspondent.
const { MD } = vm.runInNewContext(`${readFileSync(join(www, 'md.js'), 'utf8')}\n;({ MD })`);
const titres = md => [...MD.render(md, { img: s => s, link: x => x, task: () => '' }).matchAll(/<h([1-3])>([\s\S]*?)<\/h\1>/g)].map(m => m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
const partie = (l, ix) => `Object.assign(window.CONTENT, ${JSON.stringify(Object.fromEntries([...Object.keys(index.art), ...fiches].map(id => [id, l[id]])))});\nwindow.MED = ${JSON.stringify(ix)};\n`;
writeFileSync(join(www, 'content-fr.js'), partie(content, index));
writeFileSync(join(www, 'content-en.js'), `${partie(anglais, indexEn)}window.TITRES_FR = ${JSON.stringify(Object.fromEntries(traduites.map(id => [id, titres(content[id])])))};\n`);
writeFileSync(out, `window.CONTENT = {};\nwindow.VERSION = ${JSON.stringify(version)};\n`);
console.log(`${chapters} chapitres (${traduites.length} en anglais), ${Object.keys(index.art).length} articles (${Object.values(indexEn.art).filter(a => !a.fr).length} en anglais) -> ${out}`);
// Livres EPUB (manuel, encyclopédie, mode d'emploi), à partir du content.js qui vient d'être écrit.
await import('./build-epub.mjs');
