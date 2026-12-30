// Vitesse, tuiles du tableau de bord, radio, partage et sauvegarde (export, import, copie automatique) :
// node tools/test-foyer.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome, 9358 par défaut] [un mot : ces essais seuls]
// Sauvegarde.java est remplacé par un faux qui range le fichier comme lui ; aucun vrai fichier n'est écrit.
// Module absent : un message, la copie automatique continue, le plan familial reste lisible, et rien n'est effacé.
import { IMPORT_SIMULE } from './import-simule.mjs';
import { preparer } from './essais.mjs';
import { modulesPage } from './sources-app.mjs';

const [port = '8377', debugPort = '9358', seul = ''] = process.argv.slice(2), MODULES = modulesPage();
const o = await preparer({ port, debugPort, seul, mini: 70, ponts: `
  window.Offline = { start: note('gps'), stop: note('gpsStop') }; window.Rappels = { set: note('rappels') };
  window.Device = new Proxy({ shareText: note('partage'), shareApk: note('apk'), openUrl: note('lien'), openFm: note('fm', () => regle('fm', false)), keepAwake: note('eveil'), battery: () => 80 }, { get: (o, k) => k in o ? o[k] : () => '' });
  // Comme Sauvegarde.java : le fichier entoure les données de la page, les pas et les traces ; un résultat attend d'être lu.
  const fichier = l => JSON.stringify({ app: 'Offline', format: 1, date: 1798550000000, local: JSON.parse(l), pas: { d: { '2026-12-01': 5000 }, c: 1 }, traces: { meta: { k1: {} }, files: { k1: 'x' } } });
  const garde = (k, v) => sessionStorage.setItem('__' + k, JSON.stringify(v));
  window.Track = { list: () => regle('traces', '[]'), state: () => 'idle', points: () => '[]' };
  window.Sauvegarde = { message: () => { const m = regle('msg', ''); garde('msg', ''); return m; }, folder: () => regle('dir', ''), last: () => regle('last', 0), chooseFolder: note('dossier'), pick: note('choisir'),
    export: l => { __ap.push('export'); garde('bk', fichier(l)); }, auto: l => { __ap.push('auto'); garde('bk', fichier(l)); }, loaded: () => regle('bk', ''),
    ${IMPORT_SIMULE} };` });
const { js, verifie, ouvre, va, texte, la, nombre, appuie, appels, lit, pose, regle, ecrit, attend, bloque, essai, choisit } = o;
const fix = (t, lat, v, plus = {}) => js(`onSensors(${JSON.stringify({ lat, lon: 0, acc: 5, alt: 88, v, c: 90, t, ...plus })})`);

await essai('vitesse', async () => {
  await ouvre('#/vitesse'); const T = Date.now(); verifie(await texte('#vsub') === 'Recherche GPS…' && await texte('#vdist') === '—' && (await appels()).filter(x => /^(gps|eveil)/.test(x)).join().includes('eveil true'), 'vitesse, avant la position');
  await js(`onSensors({ perm: false })`); verifie(await texte('#vsub') === 'Position non autorisée', 'vitesse, position refusée');
  await fix(T, 0, 11.2); await fix(T + 10000, 0.001, 11.1);
  const v = await js(`Object.fromEntries(['vv', 'vsub', 'vmax', 'vmoy', 'vdist', 'vtemps', 'valt', 'vacc'].map(k => [k, document.getElementById(k).textContent]))`);
  verifie(JSON.stringify(v) === JSON.stringify({ vv: '40', vsub: 'Vers E · 90°', vmax: '40,3 km/h', vmoy: '40,0 km/h', vdist: '111 m', vtemps: '10 s', valt: '88 m', vacc: '± 5 m' }), `vitesse : ${JSON.stringify(v)}`);
  await fix(T + 10000, 0.5, 50); verifie(await texte('#vmax') === '40,3 km/h', 'vitesse, même position comptée deux fois'); await fix(T + 12000, 0.9, 60, { acc: 80 }); verifie(await texte('#vmax') === '40,3 km/h' && await texte('#vdist') === '111 m', 'vitesse, position imprécise comptée');
  // Le compteur tourne aussi hors de la page, tant qu'Offline reste ouvert.
  await va('#/outils'); await fix(T + 20000, 0.002, 11.1); await va('#/vitesse'); verifie(await texte('#vdist') === '222 m', `vitesse, compteur hors de la page : ${await texte('#vdist')}`);
  await appuie('#vz'); verifie(await texte('#vdist') === '—' && await texte('#vmax') === '—', 'vitesse, remise à zéro');
});

await essai('tuiles', async () => {
  await ouvre('#/tuiles'); const cles = () => js(`[...document.querySelectorAll('.ordre-r')].map(r => r.dataset.k + (r.querySelector('.on') ? '+' : '')).join()`);
  verifie(await cles() === 'cap+,alt+,pos+,pres+,soleil+,vit+,bat,sat,pas', `tuiles : ${await cles()}`);
  await appuie('[data-k="bat"] .sw'); verifie((await lit('hud'))[6].join() === 'bat,true', 'tuile allumée non gardée');
  await js(`document.querySelector('[data-k="alt"] .grip').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))`); verifie((await cles()).startsWith('alt+,cap+') && (await lit('hud'))[0][0] === 'alt', 'tuile déplacée au clavier');
  await appuie('[data-k="alt"] .grip'); await appuie('[data-pas="1"]'); verifie((await cles()).startsWith('cap+,alt+'), 'tuile descendue par le menu');
  await va('#/'); verifie(await js(`[...document.querySelectorAll('#hud .hud-t')].map(x => x.dataset.k).join()`) === 'cap,alt,pos,soleil,vit,bat', `tableau de bord : ${await js(`[...document.querySelectorAll('#hud .hud-t')].map(x => x.dataset.k).join()`)}`);
  await va('#/tuiles'); await js(`MORE['/tuiles'].find(x => x[0] === 'Rétablir')[1]()`); verifie(await cles() === 'cap+,alt+,pos+,pres+,soleil+,vit+,bat,sat,pas' && await lit('hud') === null, 'tuiles, rétablir');
});

await essai('radio', async () => {
  await ouvre('#/radio'); verifie(await nombre('#rdep option') > 95, 'radio, départements'); await ecrit('#rdep', '13', 'change');
  verifie((await texte()).includes('ici Provence') && (await texte('.rfm')) === '103.6 MHz'.replace('.', ',') && (await texte()).includes('à Marseille') && (await lit('pims')).dep === '13', `radio : ${(await texte()).slice(-300)}`);
  verifie(await js(`document.querySelector('#rfreq').placeholder`) === '103,6 MHz', 'radio, fréquence proposée'); await ecrit('#rfreq', '101,2'); verifie(JSON.stringify(await lit('pims')) === '{"dep":"13","freq":"101,2"}', 'radio, fréquence notée');
  await ecrit('#rdep', '32', 'change'); verifie((await texte()).includes('Pas de station ici dédiée') && await js(`document.querySelector('#rfreq').value`) === '101,2', 'radio, département sans station');
  await appels(); await appuie('#rfm'); verifie(!await js(`document.querySelector('#rnofm').hidden`), 'radio FM absente non dite'); await regle('fm', true); await appuie('#rfm'); verifie(await js(`document.querySelector('#rnofm').hidden`), 'radio FM présente');
  await appuie('#rweb'); verifie((await appels()).includes('lien https://www.radiofrance.com/frequences'), 'radio, lien');
  await ecrit('#rdep', '13', 'change'); await va('#/pims'); verifie((await texte('[data-s="alerte"]')).includes('Radio') && await js(`document.querySelector('[data-p="alerte.radio"]').value`) === 'ici Provence · 101,2', 'radio, plan familial');
});

await essai('partage', async () => {
  await ouvre('#/partager'); verifie(await la('.qr') && await texte('.share-url') === 'https://github.com/technomade-pro/offline-public/releases/latest/download/offline.apk', 'partage'); await appels();
  await appuie('#slink'); await appuie('#sapk'); const a = await appels(); verifie(a[0].startsWith('partage ') && a[0].endsWith('offline.apk') && a[1].trim() === 'apk', `partage : ${a}`);
});

// Données de l'utilisateur, plus des données téléchargées et des réglages propres au téléphone, qui ne doivent pas partir.
const DONNEES = { notes: [{ id: 'n1', title: 'Citerne', body: 'pleine', cat: '', at: 1 }], todos: [{ id: 't1', text: 'Eau', cat: '', due: '', done: false, at: 1 }], events: [], points: [{ id: 'p1', name: 'Puits', lat: 47, lon: 0, addr: '' }], pims: { dep: '13' }, pfms: { personnes: [{ nom: 'Ana' }], maj: 5 },
  kit: { on: { eau: 1 }, per: {}, extra: [] }, favs: ['m-brulure'], pedoSess: [{ id: 's1' }], pedo: { len: 70 }, tasks: { a: 1 }, stock: [{ id: 'k1', nom: 'Riz', cat: 'Conserves', dlc: '', qte: 1, at: 1 }], stockBase: { 1: 'x' }, theme: 'nuit' };
const TELECHARGE = { risk: { commune: 'X' }, wxc_1: 1, dem_1: 1, syncOk: 1, carbuNear: 1, avisBrouillon: { txt: 'a' }, res: 1, obs: 1 };
const remplir = async d => { for (const [k, v] of Object.entries(d)) await pose(k, v); };
const donnees = () => js(`JSON.stringify(Object.fromEntries(${JSON.stringify(Object.keys(DONNEES))}.map(k => [k, JSON.parse(localStorage.getItem(k))])))`);

await essai('export', async () => {
  await ouvre('#/outils'); await remplir({ ...DONNEES, ...TELECHARGE, sauvegardeAuto: true }); await ouvre('#/sauvegarde'); await appels(); await appuie('#bkexp');
  const f = JSON.parse(await js(`JSON.parse(sessionStorage.getItem('__bk'))`)), L = f.local;
  verifie(Object.entries(DONNEES).every(([k, v]) => L[k] === JSON.stringify(v)), 'export, données manquantes ou changées'); verifie(![...Object.keys(TELECHARGE), 'sauvegardeAuto', 'backupSig'].some(k => k in L), `export, données du téléphone : ${Object.keys(L)}`);
  await js(`onBackup('export:1')`); verifie((await texte('.toast')).includes('Sauvegarde enregistrée'), 'export réussi non dit'); await js(`onBackup('export:0')`); verifie((await texte('.toast')).includes('Échec de la sauvegarde'), 'export raté non dit');
  await js(`onBackup('import:0')`); verifie((await texte('.toast')).includes('Fichier non reconnu'), 'fichier refusé non dit'); await js(`onBackup('folder:0')`); verifie((await texte('.toast')).includes('Dossier non accessible'), 'dossier refusé non dit');
});

await essai('import', async () => {
  await ouvre('#/outils'); await remplir({ ...DONNEES, ...TELECHARGE }); await ouvre('#/sauvegarde'); await appuie('#bkexp'); await appuie('#bkimp'); verifie((await appels()).includes('choisir'), 'import, choix du fichier');
  await remplir({ notes: [], stock: [{ id: 'autre', nom: 'Sel', cat: '', dlc: '', qte: 1, at: 1 }], favs: ['x'], theme: 'jour', risk: { commune: 'Ici' } });
  await js(`onBackup('import:1')`); const r = await texte('#bkload'); verifie(/Notes1.*Tâches1.*Points1.*Traces1.*Podomètre2.*Favoris1.*Stock2.*Réglages et le reste\d/.test(r) && !r.includes('Calendrier'), `import, résumé : ${r}`);
  // Un premier appui arme le bouton ; rien ne change avant le second.
  await appuie('#bkgo'); verifie((await lit('stock'))[0].id === 'autre' && !(await appels()).some(x => x.startsWith('prepare')), 'import au premier appui');
  // Seulement une partie : le stock ; le reste ne bouge pas.
  await js(`document.querySelectorAll('[data-bk]').forEach(c => { c.checked = c.dataset.bk === '10'; c.dispatchEvent(new Event('change')); })`); await js(`window.__avant = 1`); await appuie('#bkgo'); await o.pret();
  verifie((await lit('stock'))[0].id === 'k1' && (await lit('notes')).length === 0 && (await lit('favs')).join() === 'x' && await lit('theme') === 'jour', 'import d\'une partie');
  // Tout.
  await js(`onBackup('import:1')`); await attend(`document.querySelector('#bkgo')`); await appuie('#bkgo'); await js(`window.__avant = 1`); await appuie('#bkgo'); await o.pret();
  verifie(await donnees() === JSON.stringify(DONNEES), `import complet : ${await donnees()}`); verifie((await lit('risk')).commune === 'Ici', 'import, données téléchargées remplacées'); verifie((await js(`location.hash`)) === '#/', 'import, retour à l\'accueil');
  // Rien de coché : bouton éteint. Échec côté Android : rien n'est remplacé.
  await pose('notes', []); await js(`onBackup('import:1')`); await attend(`document.querySelector('#bkgo')`); await js(`document.querySelectorAll('[data-bk]').forEach(c => { c.checked = false; c.dispatchEvent(new Event('change')); })`); verifie(await js(`document.querySelector('#bkgo').disabled`), 'import, rien de coché');
  await js(`sessionStorage.setItem('__impRep', 'exception')`); await js(`onBackup('import:1')`); await appuie('#bkgo'); await appuie('#bkgo'); verifie((await texte('.toast')).includes('Échec de l') && (await lit('notes')).length === 0 && await la('#bkgo'), 'import raté : données remplacées'); await js(`sessionStorage.removeItem('__impRep')`);
  // Fichier abîmé : pas de résumé.
  await regle('bk', '{"app":'); await va('#/outils'); await va('#/sauvegarde'); await js(`onBackup('import:1')`); verifie(!await la('#bkgo'), 'import, fichier abîmé');
});

await essai('réouverture', async () => {
  // Android a fermé Offline pendant le choix du fichier : le résultat attend, la page Sauvegarde se rouvre avec le résumé.
  await ouvre('#/outils'); await remplir(DONNEES); await ouvre('#/sauvegarde'); await appuie('#bkexp'); await regle('msg', 'import:1'); await ouvre('#/outils'); verifie(await attend(`document.querySelector('#bkgo')`) && await js(`location.hash`) === '#/sauvegarde', 'import après une fermeture');
  verifie(await donnees() === JSON.stringify(DONNEES), 'données changées avant la confirmation');
});

await essai('automatique', async () => {
  const cache = () => js(`Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))`);
  await ouvre('#/outils'); await regle('dir', ''); await ouvre('#/sauvegarde'); await appuie('#bkauto'); verifie((await appels()).includes('dossier') && !await la('#bkauto.on'), 'copie automatique sans dossier');
  await regle('dir', 'Copies'); await js(`onBackup('folder:1')`); verifie((await texte('.toast')).includes('Sauvegarde automatique activée') && !(await appels()).includes('auto') && await la('#bkauto.on'), 'Offline vide : copie inutile');
  await pose('notes', DONNEES.notes); await cache(); verifie((await appels()).includes('auto'), 'copie à la fermeture'); await cache(); verifie(!(await appels()).includes('auto'), 'copie sans changement'); await pose('todos', DONNEES.todos); await cache(); verifie((await appels()).includes('auto'), 'copie après un changement');
  await va('#/outils'); await va('#/sauvegarde'); await appuie('#bkauto'); verifie(await la('.modal') && await lit('sauvegardeAuto') === null, 'couper sans confirmation'); await choisit('.modal button', 'Couper'); verifie(await lit('sauvegardeAuto') === false && !await la('#bkauto.on'), 'copie coupée');
  await pose('todos', []); await cache(); verifie(!(await appels()).includes('auto'), 'copie faite alors qu\'elle est coupée'); await appuie('#bkauto'); verifie((await appels()).includes('auto') && await la('#bkauto.on'), 'copie rallumée');
  await va('#/reglages'); verifie(await la('#swbak.on') && (await texte()).includes('Copies'), 'interrupteur des Réglages'); await appuie('#swbak'); await choisit('.modal button', 'Couper'); verifie(!await la('#swbak.on') && (await texte()).includes('Coupée · Copies'), 'Réglages, copie coupée');
});

await essai('modules absents', async () => {
  await ouvre('#/outils'); await remplir(DONNEES); await regle('dir', 'Copies'); await ouvre('#/sauvegarde'); await appuie('#bkexp'); await bloque(MODULES);
  for (const [f, p] of [['app-vitesse.js', 'vitesse'], ['app-tuiles.js', 'tuiles'], ['app-radio.js', 'radio'], ['app-partage.js', 'partager'], ['app-sauvegarde.js', 'sauvegarde']]) if (MODULES.includes(f)) { await ouvre('#/' + p); verifie(await texte('#title') === 'Page indisponible', `${f} absent : pas de message`); }
  await ouvre('#/pims'); verifie(await js(`document.querySelector('[data-p="personnes.0.nom"]').value`) === 'Ana' && await js(`document.querySelector('[data-p="alerte.radio"]').value`) === 'ici Provence · 103,6 MHz', 'plan familial illisible sans les modules'); await va('#/kit'); verifie(await nombre('.kit-it') > 20, 'kit illisible sans les modules');
  await va('#/urgence'); verifie((await texte()).length > 100, 'page Urgence en panne sans les modules'); await va('#/'); await fix(Date.now(), 47, 3); verifie(await nombre('#hud .hud-t') > 3, 'tableau de bord en panne sans les modules');
  // Un import arrivé sans la page : rien n'est effacé, rien ne tourne en rond ; la copie automatique continue.
  await js(`onBackup('import:1')`); await js(`H.pause(900)`); await va('#/outils'); await js(`H.pause(700)`); verifie(await js(`location.hash`) === '#/outils', 'import sans le module : la page revient sans cesse'); verifie(await donnees() === JSON.stringify(DONNEES), 'import sans le module : données changées');
  await appels(); await pose('todos', []); await js(`backupAuto()`); verifie((await appels()).includes('auto'), 'copie automatique arrêtée sans le module'); await va('#/sauvegarde'); await js(`onBackup('folder:1')`); verifie(await texte('#title') === 'Page indisponible', 'dossier choisi sans le module'); await va('#/reglages'); verifie(await la('#swbak.on'), 'Réglages en panne sans le module');
  await bloque([]);
});
await o.fin();
