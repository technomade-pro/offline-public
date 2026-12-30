// Import d'une sauvegarde, côté page : tout ou rien, même coupé au milieu.
// node tools/test-import.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome, 9361 par défaut] [groupe]
// Arrêt et mémoire pleine à chaque écriture de la page, import d'une partie, refus, écran d'attente, copie illisible, second import,
// anglais, ancienne adresse. Le côté Android (fichiers, traces, pas) est vérifié par tools/test-import-java.mjs.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { preparer } from './essais.mjs';
import { recharger, root } from './harnais.mjs';
import { IMPORT_SIMULE } from './import-simule.mjs';

const [port = '8377', debugPort = '9361', seul = ''] = process.argv.slice(2);
const o = await preparer({ port, debugPort, seul, mini: 55, ponts: `
  window.Rappels = { set: note('rappels') }; window.Track = { list: () => '[]', state: () => 'idle', points: () => '' };
  window.Sauvegarde = { message: () => regle('msg', ''), folder: () => 'Drive', last: () => 0, chooseFolder() {}, pick: note('choisir'), export: note('export'), auto: note('auto'), loaded: () => regle('bk', ''), ${IMPORT_SIMULE} };` });
const { js, verifie, ouvre, va, texte, la, appuie, appels, essai, attend } = o;

await ouvre('#/');
// Données du téléphone, puis celles de la sauvegarde ; « risk » et « stockEnCours » restent toujours celles du téléphone.
const ICI = { notes: '[{"id":"a","title":"Ancienne","body":"","at":1}]', stock: '[{"id":"s","nom":"Sel","qte":1,"at":1}]', points: '[]', theme: '"jour"', reglageSeul: '1', favs: '["x"]', langue: '"fr"', welcomed: 'true', risk: '{"commune":"Ici"}', stockEnCours: 'null' };
const FICHIER = { notes: '[{"id":"b","title":"Été \\"neuf\\"","body":"é","at":2}]', stock: '[{"id":"r","nom":"Riz","qte":3,"at":2}]', todos: '[{"id":"t","text":"Gaz","done":false,"at":1}]', theme: '"nuit"', langue: '"fr"', welcomed: 'true', risk: '{"commune":"Ailleurs"}' };
// Une partie absente de la sauvegarde (favoris, points) n'est pas proposée : elle reste celle du téléphone.
const TOUT = { favs: ICI.favs, points: ICI.points, notes: FICHIER.notes, stock: FICHIER.stock, todos: FICHIER.todos, theme: FICHIER.theme, langue: '"fr"', welcomed: 'true', risk: ICI.risk, stockEnCours: 'null' };
const trie = d => JSON.stringify(Object.fromEntries(Object.entries(d).sort()));
const pose = d => js(`localStorage.clear(); Object.entries(${JSON.stringify(d)}).forEach(([k, v]) => localStorage.setItem(k, v)); 1`);
// Mémoire de la page, sans le témoin ni ce que l'ouverture ajoute d'elle-même.
const memoire = () => js(`JSON.stringify(Object.fromEntries(Object.entries({ ...localStorage }).filter(([k]) => ${JSON.stringify([...new Set([...Object.keys(ICI), ...Object.keys(FICHIER)])])}.includes(k)).sort()))`);
const sauvegarde = (local = FICHIER) => js(`sessionStorage.setItem('__bk', ${JSON.stringify(JSON.stringify(JSON.stringify({ app: 'Offline', format: 1, date: 1798550000000, local, pas: { d: { '2026-12-01': 5 }, c: 1 }, traces: { meta: { k: {} }, files: { k: 'x' } } })))})`);
const depart = async (local) => { await js(`sessionStorage.clear()`); await pose(ICI); await sauvegarde(local); await ouvre('#/sauvegarde'); await js(`onBackup('import:1')`); await attend(`document.querySelector('#bkgo')`); };
const coche = (...noms) => js(`document.querySelectorAll('[data-bk]').forEach(c => { c.checked = ${JSON.stringify(noms)}.some(n => c.closest('label').textContent.startsWith(n)); c.dispatchEvent(new Event('change')); })`);
const remplace = async () => { await appuie('#bkgo'); await js(`window.__avant = 1`); await appuie('#bkgo'); await o.pret(); };
const demarre = async (h = '#/') => { await js(`sessionStorage.removeItem('__vu')`); await ouvre(h); };
const copie = () => js(`!!sessionStorage.getItem('__imp')`), temoin = () => js(`localStorage.getItem('importTemoin')`);

await essai('import complet', async () => {
  await depart(); await appels(); await appuie('#bkgo'); verifie(!await copie() && await memoire() === trie(ICI), 'import au premier appui'); await js(`window.__avant = 1`); await appuie('#bkgo'); await o.pret();
  verifie(await memoire() === trie(TOUT), `import complet : ${await memoire()}`); verifie(await js(`localStorage.getItem('reglageSeul')`) === null, 'réglage absent de la sauvegarde encore là');
  verifie((await texte('.toast')).includes('Import terminé') && await js(`location.hash`) === '#/', 'import terminé non dit'); verifie(await copie() && !!await temoin(), 'copie supprimée avant d\'être sûr du disque'); verifie(await js(`!('importTemoin' in JSON.parse(backupLocal()))`), 'témoin mis dans la sauvegarde');
  verifie((await appels()).some(x => x.startsWith('rappels')), 'rappels non reprogrammés');
  // Même processus : rien à refaire. Une note écrite ensuite n'est jamais remplacée. Nouveau processus : copie supprimée.
  await js(`store.set('notes', [{ id: 'c', title: 'Après', body: '', at: 3 }])`); await ouvre('#/'); verifie((await js(`localStorage.getItem('notes')`)).includes('Après') && await copie(), 'même processus : import refait');
  await demarre(); verifie((await js(`localStorage.getItem('notes')`)).includes('Après') && !await copie() && await temoin() === null, 'nouveau démarrage : note remplacée ou copie gardée');
  await demarre(); verifie(await js(`localStorage.getItem('notes')`).then(x => x.includes('Après')) && !await la('.modal') && await js(`window.importAttente`) === null, 'démarrage suivant');
});

await essai('import d\'une partie', async () => {
  await depart(); await coche('Stock', 'Traces'); await appels(); await js(`window.__p = Sauvegarde.importPreparer; Sauvegarde.importPreparer = (...a) => { sessionStorage.setItem('__args', a.slice(1).join()); return __p(...a); }`); await remplace();
  verifie(await memoire() === trie({ ...ICI, stock: FICHIER.stock }) && await js(`localStorage.getItem('reglageSeul')`) === '1', `une partie : ${await memoire()}`); verifie(await js(`sessionStorage.getItem('__args')`) === 'true,false', 'une partie : traces et pas');
  // Disque en retard : tout ce que la page avait écrit est perdu, la reprise remet le même état, le reste compris.
  await pose(ICI); await demarre(); verifie(await memoire() === trie({ ...ICI, stock: FICHIER.stock }), `une partie, reprise : ${await memoire()}`);
});

// Chaque écriture ou effacement de la page peut être le dernier : perdu (Offline tué) ou refusé (mémoire pleine).
await essai('coupures', async () => {
  for (const parties of [null, ['Notes'], ['Réglages']]) {
    await depart(); if (parties) await coche(...parties); await remplace();
    const r = await js(`(() => { const ici = ${JSON.stringify(ICI)}, P = Storage.prototype, vrai = { setItem: P.setItem, removeItem: P.removeItem }, tri = () => JSON.stringify(Object.entries({ ...localStorage }).filter(([k]) => k !== 'importTemoin').sort());
      const remet = () => { localStorage.clear(); Object.entries(ici).forEach(([k, v]) => localStorage.setItem(k, v)); sessionStorage.removeItem('__vu'); importAttente = null; };
      remet(); importReprise(); const voulu = tri(), rates = []; let essais = 0;
      for (const refuse of [false, true]) for (let n = 0; n < 60; n++) {
        remet(); let i = 0, coupe = false;
        for (const f of ['setItem', 'removeItem']) P[f] = function (...a) { if (this !== localStorage) return vrai[f].apply(this, a); if (i++ < n) return vrai[f].apply(this, a); if (refuse && f === 'removeItem') return vrai[f].apply(this, a); coupe = true; if (refuse) throw new DOMException('plein', 'QuotaExceededError'); };
        importReprise(); Object.assign(P, vrai); if (!coupe) break; essais++;
        if (refuse && !importAttente) rates.push('refus non signalé ' + n);
        sessionStorage.removeItem('__vu'); importAttente = null; importReprise();
        if (tri() !== voulu || importAttente || !localStorage.getItem('importTemoin')) rates.push((refuse ? 'refus ' : 'arrêt ') + n + ' ' + tri());
        sessionStorage.removeItem('__vu'); importReprise(); if (sessionStorage.getItem('__imp')) rates.push('copie gardée ' + n); sessionStorage.setItem('__imp', window.__copie ||= JSON.stringify(0));
      } return { essais, rates, voulu }; })()`.replace('remet(); importReprise(); const', 'window.__copie = sessionStorage.getItem(\'__imp\'); remet(); importReprise(); const'));
    verifie(r.essais > (parties ? 5 : 14) && !r.rates.length, `coupures (${parties || 'tout'}), ${r.essais} essais : ${r.rates.slice(0, 3)}`);
    verifie(r.voulu.includes(parties?.[0] === 'Réglages' ? 'Ancienne' : 'neuf') && r.voulu.includes('Ici'), `coupures (${parties || 'tout'}), état voulu : ${r.voulu}`);
  }
});

await essai('refus', async () => {
  for (const [rep, mot] of [['place', 'presque pleine'], ['fichier', 'abîmée'], ['exception', 'Échec de l'], ['', 'Échec de l']]) {
    await depart(); await js(`${rep ? `sessionStorage.setItem('__impRep', '${rep}')` : 'Sauvegarde.importPreparer = () => undefined'}`); await appuie('#bkgo'); await appuie('#bkgo');
    verifie((await texte('.toast')).includes(mot) && await memoire() === trie(ICI) && !await copie() && await la('#bkgo') && await js(`window.importAttente`) === null, `refus « ${rep} » : ${await texte('.toast')}`);
  }
  await depart({ ...FICHIER, notes: 'é'.repeat(5e6) }); await appels(); await appuie('#bkgo'); await appuie('#bkgo'); verifie((await texte('.toast')).includes('trop grande') && !(await appels()).some(x => x.startsWith('prepare')) && await memoire() === trie(ICI), 'sauvegarde trop grande');
  await depart({ ...FICHIER, notes: [1] }); await appuie('#bkgo'); await appuie('#bkgo'); verifie((await texte('.toast')).includes('abîmée') && await memoire() === trie(ICI), 'sauvegarde avec une donnée abîmée');
});

await essai('attente', async () => {
  await depart(); await js(`sessionStorage.setItem('__impErr', 'place')`); await remplace(); const page = await texte();
  verifie(await texte('#title') === 'Import à terminer' && page.includes('42 Mo') && await la('#impre'), `écran d'attente : ${page}`); verifie(await memoire() === trie(ICI), 'attente : données déjà changées'); await js(`localStorage.removeItem('autoRefreshAt')`); await demarre(); verifie(!await la('#boot') && !await js(`localStorage.getItem('autoRefreshAt')`), 'attente : téléchargement automatique ou écran d\'ouverture');
  await js(`dispatchEvent(new Event('hashchange'))`); await appels();
  for (const h of ['#/notes', '#/note?id=new', '#/taches', '#/calendrier', '#/stock', '#/points', '#/trace', '#/podometre', '#/sauvegarde', '#/reglages']) { await va(h); verifie(await la('#impre'), `attente, saisie possible : ${h}`); }
  for (const h of ['#/urgence', '#/bibliotheque', '#/manuel', '#/c/Eau', '#/pims', '#/kit', '#/medicaments', '#/outils', '#/map', '#/meteo', '#/lampe']) { await va(h); verifie(!await la('#impre') && (await texte()).length > 20, `attente, page fermée : ${h}`); }
  await js(`store.set('favs', ['y'])`); verifie((await texte('.toast')).includes('rien n’est enregistré') && await memoire() === trie(ICI), 'attente : saisie acceptée'); await js(`store.set('scroll', { a: 1 })`); verifie(await js(`localStorage.getItem('scroll')`) === '{"a":1}', 'attente : lecture gênée');
  await va('#/outils'); await appels(); await js(`localStorage.removeItem('backupSig'); backupAuto(); syncReminders(); onBackup('import:1')`); await H(400); verifie(await js(`location.hash`) === '#/outils' && !(await appels()).some(x => /^(auto|rappels|prepare|export)/.test(x)), 'attente : copie automatique, rappels ou second import');
  // Toujours plein : pas de boucle, le bouton réessaie. Place revenue : terminé.
  await va('#/'); await js(`window.__avant = 1`); await appuie('#impre'); await o.pret(); verifie(await la('#impre'), 'attente : nouvel essai sans place'); await demarre('#/notes'); verifie(await la('#impre') && await copie(), 'attente perdue au démarrage suivant');
  await js(`sessionStorage.removeItem('__impErr')`); await va('#/'); await js(`window.__avant = 1`); await appuie('#impre'); await o.pret(); verifie(await memoire() === trie(TOUT) && !await la('#impre'), 'place revenue : import non terminé');
  // Écriture refusée par la page elle-même.
  await depart(); await js(`sessionStorage.setItem('__impErr', 'place')`); await remplace(); await js(`sessionStorage.removeItem('__impErr'); (() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === localStorage) throw new Error('plein'); return s.call(this, k, v); }; importReprise(); Storage.prototype.setItem = s; route(); })()`);
  verifie(await la('#impre') && await copie(), 'écriture refusée : pas d\'écran d\'attente'); await demarre(); verifie(await memoire() === trie(TOUT), 'écriture refusée, puis reprise');
  // Pont en panne : Offline s'ouvre.
  await js(`sessionStorage.setItem('__imp', 'abîmé')`); await demarre('#/urgence'); verifie((await texte()).length > 20 && !await la('#impre'), 'pont en panne : Urgence fermée');
});

await essai('copie illisible', async () => {
  await depart(); await js(`sessionStorage.setItem('__impErr', 'illisible')`); await remplace(); verifie((await texte('.modal')).includes('Import interrompu') && await la('#homeBody'), 'copie illisible non dite'); await appels(); await js(`localStorage.removeItem('backupSig'); backupAuto()`); verifie(!(await appels()).some(x => x.startsWith('auto')), 'copie illisible : copie automatique avant la réponse');
  await appuie('.modal [data-no]'); await demarre(); verifie(await la('.modal [data-oui]'), 'copie illisible : oubliée sans réponse'); await appuie('.modal [data-oui]'); await attend(`location.hash === '#/sauvegarde'`);
  verifie((await appels()).includes('fini') && !await copie() && await la('#bkimp'), 'copie illisible non supprimée'); await demarre(); verifie(!await la('.modal'), 'copie illisible redite');
});

await essai('second import', async () => {
  // Avant que le premier soit sûr du disque : une note écrite entre les deux doit survivre à une reprise du second.
  await depart(); await remplace(); await js(`store.set('notes', [{ id: 'c', title: 'Entre-deux', body: '', at: 3 }])`); await sauvegarde({ stock: '[{"id":"z","nom":"Eau","qte":9,"at":1}]' }); await ouvre('#/sauvegarde'); await js(`onBackup('import:1')`); await attend(`document.querySelector('#bkgo')`); await coche('Stock'); await remplace();
  const voulu = await memoire(); verifie(voulu.includes('Entre-deux') && voulu.includes('Eau') && voulu.includes('Gaz'), `second import : ${voulu}`); await pose(ICI); await demarre(); verifie(await memoire() === voulu, `second import, reprise : ${await memoire()}`); await demarre(); verifie(!await copie(), 'second import : copie gardée');
});

await essai('anglais, script absent, ancienne adresse', async () => {
  await depart(); await js(`sessionStorage.setItem('__impErr', 'place'); localStorage.setItem('langue', '"en"')`); await sauvegarde(); await js(`sessionStorage.setItem('__imp', JSON.stringify({ id: 'x1', garde: '^risk$', pose: { notes: '[]' } }))`); await demarre(); verifie(await texte('#title') === 'Import not finished' && /Free up at least 42 MB/.test(await texte()) && !/[éèà]/.test(await texte()), `attente en anglais : ${await texte()}`);
  await depart(); await o.bloque(['reprise.js']); await ouvre('#/sauvegarde'); await appels(); await appuie('#bkimp'); verifie(!(await appels()).includes('choisir') && await js(`document.querySelector('.bottomnav .on') !== null`), 'import proposé sans reprise.js'); await o.bloque([]);
  const FICHE = pathToFileURL(path.join(root, 'app/src/main/assets/www/index.html')).href, PRET = `typeof store === 'object' && document.querySelector('.bottomnav .on')`;
  await recharger(o, FICHE + '#/', PRET); await js(`sessionStorage.clear(); sessionStorage.setItem('__imp', JSON.stringify({ id: 'f1', garde: '^langue$', pose: { notes: '[7]' } })); localStorage.setItem('favs', '["x"]')`);
  await recharger(o, FICHE + '#/outils', PRET); verifie(await js(`localStorage.getItem('notes')`) === '[7]' && await js(`localStorage.getItem('favs')`) === null, 'ancienne adresse : reprise'); await js(`localStorage.clear(); sessionStorage.clear()`);
});

function H(ms) { return new Promise(r => setTimeout(r, ms)); }
await o.fin();
