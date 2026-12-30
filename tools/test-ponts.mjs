// Échanges entre Java et JavaScript, dans les deux sens, lus dans le code (rien n'est lancé) :
// node tools/test-ponts.mjs [--liste]
// 1. Chaque fonction que Java appelle dans la page (window.onX&&onX(…), markBack…) existe bien dans un fichier de www/.
//    Java ne signale rien quand elle manque : la panne serait silencieuse.
// 2. Chaque méthode Android appelée par la page (Track.start()…) existe en Java avec @JavascriptInterface.
// 3. Les fonctions appelées par Java sont visibles par la page entière : dans un module, seulement si elles sont sur window.
// 4. Chaque page prise dans un module (window.renderX || pageAbsente, carnetAbsent, stockAbsent, meteoAbsente, pasAbsents, sauvegardeAbsente, risquesAbsents, tracesAbsentes ou cartesAbsentes) y est bien posée sur window : une faute de frappe
//    afficherait sinon « Page indisponible » sans autre signe.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { modulesPage } from './sources-app.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const www = path.join(root, 'app/src/main/assets/www'), javaDir = path.join(root, 'app/src/main/java/fr/offline/manuelsurvie');
// Fichiers chargés par index.html, sans les données générées.
const html = readFileSync(path.join(www, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(f => f !== 'content.js' && !f.includes('/'));
const js = Object.fromEntries(scripts.map(f => [f, readFileSync(path.join(www, f), 'utf8')]));
const java = Object.fromEntries(readdirSync(javaDir).filter(f => f.endsWith('.java')).map(f => [f.slice(0, -5), readFileSync(path.join(javaDir, f), 'utf8')]));
const echecs = [];

// ---------- Java vers la page ----------
const appels = new Map();
for (const [classe, src] of Object.entries(java)) {
  for (const m of src.matchAll(/window\.(\w+)\s*&&|\bjs\("(on\w+)"/g)) { const f = m[1] || m[2]; appels.set(f, [...new Set([...(appels.get(f) || []), classe])]); }
}
const modules = modulesPage();
const definie = f => Object.keys(js).filter(n => new RegExp(`window\\.${f}\\s*=(?!=)${modules.includes(n) ? '' : `|^(?:async )?function ${f}\\(`}`, 'm').test(js[n]));
for (const [f, classes] of appels) if (!definie(f).length) echecs.push(`${classes.join(', ')} appelle ${f}(), introuvable dans la page`);

// ---------- Pages prises dans un module ----------
const prises = [...js['app.js'].matchAll(/window\.(\w+) \|\| (?:pageAbsente|carnetAbsent|stockAbsent|meteoAbsente|pasAbsents|sauvegardeAbsente|risquesAbsents|tracesAbsentes|cartesAbsentes)\b/g)].map(m => m[1]);
for (const f of prises) if (!definie(f).some(n => modules.includes(n))) echecs.push(`app.js ouvre ${f}(), qu'aucun module ne pose sur window`);
if (modules.length && !prises.length) echecs.push('Aucune page prise dans un module : contrôle à adapter');

// ---------- Page vers Java ----------
const main = java.MainActivity, ponts = {};
for (const m of main.matchAll(/addJavascriptInterface\((\w+|new ([\w.]+)\([^;]*?\)|new Object\(\) \{[\s\S]*?\n {8}\}), "(\w+)"\)/g)) {
  let classe = m[2];
  if (!classe && !m[1].startsWith('new')) classe = (main.match(new RegExp(`\\b${m[1]} = new ([\\w.]+)\\(`)) || [])[1];
  ponts[m[3]] = { classe, src: classe ? java[classe.split('.')[0]] : m[1] };
}
const exposees = src => new Set([...(src || '').matchAll(/@JavascriptInterface\s+(?:@\w+(?:\([^)]*\))?\s+)*public\s+(?:synchronized\s+)?[\w<>\[\]]+\s+(\w+)\s*\(/g)].map(m => m[1]));
const usages = {};
for (const [pont, { src }] of Object.entries(ponts)) {
  const ok = exposees(src);
  if (!ok.size) { echecs.push(`Pont ${pont} : aucune méthode lue en Java`); continue; }
  for (const [f, code] of Object.entries(js)) {
    for (const m of code.matchAll(new RegExp(`(?<![\\w$.'"/])(?:window\\.)?${pont}\\.(\\w+)\\(`, 'g'))) {
      ((usages[pont] ??= {})[m[1]] ??= new Set()).add(f);
      if (!ok.has(m[1])) echecs.push(`${f} appelle ${pont}.${m[1]}(), absente de Java`);
    }
  }
}

if (process.argv.includes('--liste')) {
  console.log('Java vers la page :');
  for (const [f, c] of [...appels].sort()) console.log(`  ${f}() : ${c.join(', ')} → ${definie(f).join(', ') || 'ABSENTE'}`);
  console.log('Page vers Java :');
  for (const [p, u] of Object.entries(usages)) console.log(`  ${p} : ${Object.entries(u).map(([m, f]) => `${m} (${[...f].join(', ')})`).join(' ; ')}`);
}
const nb = Object.values(usages).reduce((n, u) => n + Object.keys(u).length, 0);
// Un contrôle qui ne trouve rien à contrôler est un échec.
if (appels.size < 20 || Object.keys(ponts).length < 20 || nb < 50) echecs.push(`Trop peu d'échanges lus (${appels.size} appels de Java, ${Object.keys(ponts).length} ponts, ${nb} méthodes) : contrôle à adapter`);
console.log(`${appels.size} fonctions appelées par Java, ${Object.keys(ponts).length} ponts, ${nb} méthodes Android appelées par la page`);
console.log(echecs.length ? `ÉCHEC\n  ${[...new Set(echecs)].join('\n  ')}` : 'OK');
process.exit(echecs.length ? 1 : 0);
