// Lance tous les contrôles d'Offline, et résume le résultat :
// node tools/tous-les-tests.mjs [mot…]     avec un ou plusieurs mots, seulement les contrôles dont le nom en contient un
// 1. Construit le contenu (tools/build-content.mjs) : s'il échoue, tout le reste serait faux, donc arrêt.
// 2. ESLint (npm ci --ignore-scripts la première fois), puis les tests qui lisent le code.
// 3. Démarre tools/serve.mjs sur un port libre et lance les tests qui ouvrent l'application dans Chrome.
// Il faut Node 22, Chrome ou Chromium, et javac (JDK 17) pour tools/test-telephone.mjs.
// Code de sortie : 0 si tout a réussi, 1 dès qu'un contrôle échoue ou n'a pas pu être lancé.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourcesJson } from './meteo-cas.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
// Chrome ouverts en même temps, au plus : trop nombreux, ils ralentissent les pages, qui semblent alors vides à tort.
// Un par cœur du processeur, entre 2 et 4 (2 chez GitHub). Un test qui en ouvre davantage à lui seul passe sans aucun
// autre à côté.
const CHROME_MAX = Math.max(2, Math.min(4, availableParallelism()));
// Un test bloqué est arrêté au bout de ce délai.
const DELAI = 6 * 60e3;
// Signalements d'ESLint déjà connus (voir la fin de eslint.config.mjs) : un de plus est un échec.
const AVERTISSEMENTS_CONNUS = 4;

const outil = f => path.join('tools', f);
const ESLINT = path.join('node_modules', 'eslint', 'bin', 'eslint.js');
// [nom, arguments de node]
const LECTURE = [
  ['ESLint', [ESLINT, '--max-warnings', String(AVERTISSEMENTS_CONNUS)]],
  ['Ponts Java et JavaScript', [outil('test-ponts.mjs')]],
  ['Fiches sur l\'eau', [outil('test-eau.mjs')]],
  ['Fiches en anglais', [outil('test-fiches-en.mjs')]],
  ['Mode d\'emploi en anglais', [outil('test-guide-en.mjs')]],
];
// Weather.java, MeteoWatch.java, ImportSur.java et Sauvegarde.java, exécutés avec le vrai org.json d'Android : seulement où le SDK a ses sources (pas chez GitHub).
if (sourcesJson()) LECTURE.push(['Météo, code Java', [outil('test-meteo-java.mjs')]], ['Import, code Java', [outil('test-import-java.mjs')]]);
else console.log('Non lancé ici : Météo, code Java ; Import, code Java (sources d\'Android absentes du SDK)');
// [nom, Chrome ouverts à la fois, (port du serveur, port de pilotage de Chrome) => arguments de node, variables]
const CHROME = [
  ['Parcours de toutes les pages', 1, (s, c) => [outil('test-parcours.mjs'), s, c]],
  ['Parcours en anglais', 1, (s, c) => [outil('test-parcours.mjs'), s, c, '--anglais']],
  ['Boutons', 1, (s, c) => [outil('test-boutons.mjs'), s, c]],
  ['Modules', 1, (s, c) => [outil('test-modules.mjs'), s, c]],
  ['Carnet', 1, (s, c) => [outil('test-carnet.mjs'), s, c]],
  ['Stock', 1, (s, c) => [outil('test-stock.mjs'), s, c]],
  ['Météo', 1, (s, c) => [outil('test-meteo.mjs'), s, c]],
  ['Langues et documents', 1, (s, c) => [outil('test-langues.mjs'), s, c]],
  ['Foyer et sauvegarde', 1, (s, c) => [outil('test-foyer.mjs'), s, c]],
  ['Import d\'une sauvegarde', 1, (s, c) => [outil('test-import.mjs'), s, c]],
  ['Risques, carburants et synchronisation', 1, (s, c) => [outil('test-donnees.mjs'), s, c]],
  ['Navigation', 1, (s, c) => [outil('test-navigation.mjs'), s, c]],
  ['Outils', 1, (s, c) => [outil('test-outils.mjs'), s, c]],
  ['Bouton « ? »', 1, s => [outil('test-aide.mjs'), s], c => ({ CDP_PORT: c })],
  ['Bouton « ? » en anglais', 1, s => [outil('test-aide.mjs'), s, 'en'], c => ({ CDP_PORT: c })],
  ['Traduction de l\'interface', 1, (s, c) => [outil('test-langue.mjs'), s, c]],
  ['Alertes officielles en anglais', 1, (s, c) => [outil('test-alertes-en.mjs'), s, c]],
  ['Médicaments en anglais', 1, (s, c) => [outil('test-medicaments-en.mjs'), s, c]],
  ['Termes médicaux en anglais', 1, (s, c) => [outil('test-termes-en.mjs'), s, c]],
  ['Rappels alimentaires', 1, (s, c) => [outil('test-rappels.mjs'), s, c]],
  ['Consignes d\'eau VigiEau', 1, (s, c) => [outil('test-vigieau.mjs'), s, c]],
  ['Avertissement médical', 4, (s, c) => [outil('test-avis.mjs'), s, c]],
  ['Langue du téléphone', 4, (s, c) => [outil('test-telephone.mjs'), s, c]],
];

const pause = ms => new Promise(r => setTimeout(r, ms));
const duree = ms => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

// ---------- Programmes lancés, tous arrêtés à la fin ----------
const enCours = new Set();
// Chaque programme a son propre groupe : l'arrêter arrête aussi les Chrome qu'il a ouverts.
const demarre = (args, env = {}) => {
  const p = spawn(process.execPath, args, { cwd: root, env: { ...process.env, ...env }, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
  enCours.add(p);
  p.on('close', () => enCours.delete(p));
  return p;
};
const arrete = p => { try { if (process.platform === 'win32') p.kill(); else process.kill(-p.pid, 'SIGKILL'); } catch { /* déjà fini */ } };
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { enCours.forEach(arrete); process.exit(130); });

// ---------- Ports libres ----------
const libre = port => new Promise(r => { const s = createServer(); s.once('error', () => r(false)); s.listen(port, '127.0.0.1', () => s.close(() => r(true))); });
// Départ différent à chaque lancement : deux lancements sur le même PC ne se gênent pas. Reste sous 32000, où le système
// prend ses propres ports.
let prochain = 20000 + (process.pid % 100) * 100;
// Dix ports libres qui se suivent, le premier est rendu : certains tests ouvrent quatre Chrome sur quatre ports.
const dixPorts = async () => {
  for (; prochain < 32000; prochain += 10) {
    const etats = await Promise.all(Array.from({ length: 10 }, (_, i) => libre(prochain + i)));
    if (etats.every(Boolean)) { prochain += 10; return String(prochain - 10); }
  }
  throw new Error('aucun port libre');
};

// ---------- Un contrôle ----------
const resultats = [];
const lance = (nom, args, env) => new Promise(fini => {
  const debut = Date.now(), p = demarre(args, env);
  let sortie = '', trop = false;
  const garde = d => { sortie += d; };
  p.stdout.setEncoding('utf8').on('data', garde);
  p.stderr.setEncoding('utf8').on('data', garde);
  const minuterie = setTimeout(() => { trop = true; arrete(p); }, DELAI);
  p.on('close', code => {
    clearTimeout(minuterie);
    arrete(p);
    const ok = code === 0 && !trop, ms = Date.now() - debut;
    if (trop) sortie += `\nArrêté après ${duree(DELAI)} sans réponse.`;
    resultats.push({ nom, ok, ms });
    console.log(`${ok ? '✓' : '✗'} ${nom} (${duree(ms)})`);
    // Un succès tient en une ligne ; un échec montre tout ce que le test a écrit.
    if (!ok) console.log(sortie.trim().replace(/^/gm, '    '));
    fini(ok);
  });
});

// Lance les tests de Chrome sans jamais dépasser CHROME_MAX, sauf un test plus gourmand, alors seul.
async function lanceChrome(tests, serveur) {
  const attente = [...tests], actifs = new Set();
  let ouverts = 0;
  while (attente.length || actifs.size) {
    while (attente.length && (!ouverts || ouverts + attente[0][1] <= CHROME_MAX)) {
      const [nom, combien, args, env] = attente.shift();
      const port = await dixPorts();
      ouverts += combien;
      const t = lance(nom, args(serveur, port), env && env(port)).then(() => { ouverts -= combien; actifs.delete(t); });
      actifs.add(t);
    }
    await Promise.race(actifs);
  }
}

// ---------- Déroulé ----------
const debut = Date.now();
const mots = process.argv.slice(2).map(m => m.toLowerCase());
const voulu = ([nom]) => !mots.length || mots.some(m => nom.toLowerCase().includes(m));
const lecture = LECTURE.filter(voulu), chrome = CHROME.filter(voulu);
if (!lecture.length && !chrome.length) { console.error(`Aucun contrôle ne correspond à : ${mots.join(' ')}`); process.exit(1); }

if (await lance('Construction du contenu', [outil('build-content.mjs')])) {
  for (const [nom, args] of lecture) {
    if (args[0] === ESLINT && !existsSync(path.join(root, ESLINT))) {
      resultats.push({ nom, ok: false, ms: 0 });
      console.log(`✗ ${nom} : absent, lancer d'abord npm ci --ignore-scripts`);
    } else await lance(nom, args);
  }
  if (chrome.length) {
    const port = await dixPorts();
    const serveur = demarre([outil('serve.mjs')], { PORT: port });
    let pret = false;
    for (let i = 0; i < 50 && !pret; i++) { await pause(100); pret = await fetch(`http://localhost:${port}/`).then(r => r.ok).catch(() => false); }
    if (pret) await lanceChrome(chrome, port);
    else { resultats.push({ nom: 'Serveur local', ok: false, ms: 0 }); console.log('✗ Serveur local : tools/serve.mjs ne répond pas'); }
    arrete(serveur);
  }
} else console.log('Contenu non construit : les autres contrôles ne sont pas lancés.');

const rates = resultats.filter(r => !r.ok);
console.log(`\n${resultats.length - rates.length} contrôles réussis sur ${resultats.length}, en ${duree(Date.now() - debut)}.`);
if (rates.length) console.log(`ÉCHEC : ${rates.map(r => r.nom).join(', ')}`);
process.exit(rates.length ? 1 : 0);
