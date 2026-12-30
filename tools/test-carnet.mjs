// Carnet (notes, tâches, calendrier) : données de l'utilisateur, ouvertes comme sur le téléphone, avec de vrais rechargements :
// node tools/test-carnet.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome, 9352 par défaut]
// Créer, modifier, supprimer ; saisies en cours quand on quitte la page, ferme Offline ou change de langue ; rappels ;
// recherche ; export et import ; module absent, puis revenu : rien n'est perdu ni modifié.
import { ouvrirChrome, recharger } from './harnais.mjs';
import { IMPORT_SIMULE } from './import-simule.mjs';

const [port = '8377', debugPort = '9352'] = process.argv.slice(2);
const PAGE = `http://localhost:${port}/index.html`;
const echecs = [];
let controles = 0;
const verifie = (vrai, quoi) => { controles++; if (!vrai) echecs.push(quoi); };

const c = await ouvrirChrome(Number(debugPort)), { cdp, js, fermer } = c;
await cdp('Page.enable');
await cdp('Network.enable');
// Ponts Android simulés, dont l'état survit aux rechargements (sessionStorage) : derniers rappels programmés, copie des données.
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `window.__err = []; addEventListener('error', e => { if (e.message) __err.push(e.message); });
  try { if (!localStorage.getItem('welcomed')) { localStorage.setItem('welcomed', 'true'); localStorage.setItem('langue', '"fr"'); } } catch (e) {}
  window.Rappels = { set: j => sessionStorage.setItem('__rap', j) };
  window.Dictee = { listen: () => onDicteeState(true), stop() {} };
  window.Sauvegarde = { folder: () => '', last: () => 0, message: () => '', export: j => sessionStorage.setItem('__copie', j), pick: () => onBackup('import:1'), loaded: () => JSON.stringify({ date: Date.now(), local: JSON.parse(sessionStorage.getItem('__copie')) }), ${IMPORT_SIMULE}, auto() {}, chooseFolder() {} };` });
const PRET = `typeof store === 'object' && document.querySelector('.bottomnav .on')`;
const ouvre = hash => recharger(c, PAGE + hash, PRET);
const va = h => js(`H.va(${JSON.stringify(h)})`);
const lit = k => js(`JSON.parse(localStorage.getItem('${k}') || '[]')`);
const ecrit = (s, v) => js(`(() => { const e = document.querySelector('${s}'); e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
const appuie = s => js(`document.querySelector(${JSON.stringify(s)}).click()`);
const envoie = s => js(`document.querySelector('${s}').requestSubmit()`);
const texte = () => js(`document.querySelector('#content').textContent`);
const rappels = () => js(`JSON.parse(sessionStorage.getItem('__rap') || '[]')`);
const dans = j => { const d = new Date(Date.now() + j * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const essai = async (nom, f) => { try { await f(); } catch (e) { verifie(false, `${nom} : ${e.message}`); } const e = await js('__err.splice(0)').catch(() => []); verifie(!e.length, `${nom}, erreurs : ${e.join(' ; ')}`); };

await essai('notes', async () => {
  await ouvre('#/note?id=new');
  await ecrit('#ntitle', 'Citerne'); await ecrit('#ncat', 'Eau'); await ecrit('#nbody', 'Pleine <b>été</b>\nligne 2');
  let l = await lit('notes');
  const cles = Object.keys(l[0] || {}).sort().join();
  verifie(l.length === 1 && l[0].title === 'Citerne' && l[0].cat === 'Eau' && l[0].body === 'Pleine <b>été</b>\nligne 2' && cles === 'at,body,cat,id,title', `note non enregistrée pendant la saisie : ${JSON.stringify(l)}`);
  // Saisie en cours, sans « Ajouter » : page quittée, Offline fermé, langue changée.
  await va('#/outils'); verifie((await lit('notes')).length === 1, 'note perdue en quittant la page');
  await va(`#/note?id=${l[0].id}`); await ecrit('#nbody', 'Fermeture'); await cdp('Page.navigate', { url: 'about:blank' });
  await ouvre('#/notes'); verifie((await lit('notes'))[0].body === 'Fermeture' && (await texte()).includes('Citerne'), 'saisie perdue à la fermeture');
  await va(`#/note?id=${l[0].id}`); await ecrit('#nbody', 'Langue'); await js(`window.__avant = 1; setLangue('en')`);
  await js('1').catch(() => 0); await ouvre('#/notes');
  verifie((await lit('notes'))[0].body === 'Langue' && await js('LANGUE') === 'en' && (await texte()).includes('Citerne'), 'saisie perdue au changement de langue');
  await js(`setLangue('fr')`); await ouvre('#/notes');
  // Dictée, réponse d'Android (Dictee.java).
  await va(`#/note?id=${l[0].id}`); await appuie('#nmic'); verifie(/Arrêter/.test(await js(`document.querySelector('#nmic').textContent`)), 'dictée : état non affiché');
  await js(`window.onDictee && onDictee('dictée', null)`); verifie((await lit('notes'))[0].body === 'Langue dictée', 'texte dicté non enregistré');
  await appuie('#nsave'); await va('#/notes'); await appuie('.note-cats [data-c="Eau"]'); verifie((await texte()).includes('Citerne'), 'filtre par catégorie');
  // Note vide : non gardée. Suppression en deux appuis.
  await va('#/note?id=new'); await ecrit('#ntitle', 'x'); await ecrit('#ntitle', ''); verifie((await lit('notes')).length === 1, 'note vide gardée');
  await va(`#/note?id=${l[0].id}`); await appuie('#ndel'); verifie((await lit('notes')).length === 1, 'note supprimée sans confirmation');
  await appuie('#ndel'); l = await lit('notes'); verifie(l.length === 0, 'note non supprimée');
});

await essai('tâches', async () => {
  await ouvre('#/taches');
  await ecrit('#ttext', 'Brouillon'); await va('#/outils'); await va('#/taches');
  verifie((await lit('todos')).length === 0, 'tâche enregistrée sans « Ajouter »');
  await ecrit('#ttext', 'Piles'); await ecrit('#tdue', dans(1)); await ecrit('#tcat', 'Radio'); await envoie('#tadd');
  const [x] = await lit('todos');
  verifie(x && x.text === 'Piles' && x.due === dans(1) && x.cat === 'Radio' && x.done === false && Object.keys(x).sort().join() === 'at,cat,done,due,id,text', `tâche : ${JSON.stringify(x)}`);
  await appuie('[data-tedit]'); await ecrit('#etext', 'Abandon'); await va('#/outils'); verifie((await lit('todos'))[0].text === 'Piles', 'modification abandonnée mais enregistrée');
  await va('#/taches'); await ecrit('#etext', 'Piles LR6'); await envoie('#tedit'); verifie((await lit('todos'))[0].text === 'Piles LR6', 'tâche non modifiée');
  // Cochée depuis l'accueil, qui lit les mêmes données.
  await va('#/'); await js(`document.querySelector('#dash [data-todo]').click()`); verifie((await lit('todos'))[0].done === true, 'tâche non cochée depuis l\'accueil');
  await va('#/taches'); await appuie('[data-v="done"]'); await appuie('[data-tedit]'); await appuie('[data-del]'); verifie((await lit('todos')).length === 1, 'tâche supprimée sans confirmation');
  await appuie('[data-del]'); verifie((await lit('todos')).length === 0, 'tâche non supprimée');
});

await essai('calendrier et rappels', async () => {
  await ouvre('#/calendrier');
  if (dans(1).slice(0, 7) !== dans(0).slice(0, 7)) await appuie('#cnext');
  await appuie(`.cday[data-d="${dans(1)}"]`);
  await ecrit('#ctitle', 'Réunion'); await ecrit('#ctime', '18:30'); await ecrit('#crem', '60'); await envoie('#cadd');
  let [e] = await lit('events');
  verifie(e && e.title === 'Réunion' && e.date === dans(1) && e.time === '18:30' && e.rem === '60' && Object.keys(e).sort().join() === 'date,id,rem,time,title', `événement : ${JSON.stringify(e)}`);
  const prevu = h => js(`new Date('${dans(1)}T${h}').getTime()`);
  let r = await rappels();
  verifie(r.length === 1 && r[0].id === e.id && r[0].at === await prevu('17:30') && r[0].title === 'Réunion' && r[0].text === 'Demain à 18:30', `rappel : ${JSON.stringify(r)}`);
  await appuie('[data-edit]'); await ecrit('#etitle', 'Abandon'); await va('#/outils'); verifie((await lit('events'))[0].title === 'Réunion', 'événement abandonné mais enregistré');
  await va('#/calendrier'); await ecrit('#etitle', 'Réunion bis'); await ecrit('#erem', '15'); await envoie('#cedit');
  [e] = await lit('events'); r = await rappels();
  verifie(e.title === 'Réunion bis' && r.length === 1 && r[0].at === await prevu('18:15'), `événement ou rappel non modifié : ${JSON.stringify([e, r])}`);
  // Rappels reprogrammés à chaque démarrage.
  await js(`sessionStorage.removeItem('__rap')`); await ouvre('#/'); verifie((await rappels()).length === 1, 'rappel non reprogrammé au démarrage');
  verifie(await js(`document.querySelector('#dash').textContent.includes('Réunion bis')`), 'événement absent de l\'accueil');
  await va('#/calendrier'); await js(`document.querySelector('.cday[data-d="${dans(1)}"]') || document.querySelector('#cnext').click()`); await appuie(`.cday[data-d="${dans(1)}"]`);
  await appuie('[data-edit]'); await appuie('[data-del]'); await appuie('[data-del]');
  verifie((await lit('events')).length === 0 && (await rappels()).length === 0, 'événement ou rappel non supprimé');
});

// Texte tapé sans « Ajouter » ni « Enregistrer » : retrouvé après la page quittée ou Offline fermé, jamais enregistré tout seul,
// oublié après l'enregistrement ou l'abandon, absent de la sauvegarde.
const val = s => js(`(document.querySelector('${s}') || {}).value`);
const vals = async (...s) => (await Promise.all(s.map(val))).join('|');
const saisies = () => js(`Object.keys(JSON.parse(localStorage.getItem('saisiesEnCours') || 'null') || {}).join()`);
const ferme = async h => { await cdp('Page.navigate', { url: 'about:blank' }); await ouvre(h); };

await essai('saisies des tâches', async () => {
  await ouvre('#/taches'); await js(`localStorage.setItem('todos', JSON.stringify([{ id: 'a', text: 'Gaz', cat: '', due: '', done: false, at: 1 }, { id: 'b', text: 'Faite', cat: '', due: '', done: true, at: 2 }]))`);
  await ouvre('#/taches'); const avant = await js(`localStorage.getItem('todos')`), v = `Eau "été" <b>|${dans(3)}|Cave`;
  await ecrit('#ttext', 'Eau "été" <b>'); await ecrit('#tdue', dans(3)); await ecrit('#tcat', 'Cave');
  await va('#/outils'); await va('#/taches'); verifie(await vals('#ttext', '#tdue', '#tcat') === v, 'nouvelle tâche : saisie perdue en quittant la page');
  await appuie('[data-v="done"]'); await appuie('[data-v="todo"]'); verifie(await vals('#ttext', '#tdue', '#tcat') === v, 'nouvelle tâche : saisie perdue en changeant de liste');
  await ferme('#/taches'); verifie(await vals('#ttext', '#tdue', '#tcat') === v, 'nouvelle tâche : saisie perdue à la fermeture');
  verifie(await js(`localStorage.getItem('todos')`) === avant, 'saisie devenue une tâche toute seule');
  verifie(await js(`!('saisiesEnCours' in JSON.parse(backupLocal()))`), 'saisie en cours mise dans la sauvegarde');
  await envoie('#tadd'); verifie((await lit('todos')).length === 3 && await vals('#ttext', '#tdue', '#tcat') === '||' && await saisies() === '', 'saisie gardée après « Ajouter »');
  await ferme('#/taches'); verifie(await vals('#ttext', '#tdue', '#tcat') === '||', 'saisie revenue après « Ajouter »');
  await ecrit('#ttext', 'x'); await ecrit('#ttext', ''); verifie(await saisies() === '', 'saisie effacée, mais gardée');
  // Modification.
  await appuie('[data-tedit="a"]'); await ecrit('#etext', 'Gaz plein'); await ecrit('#ecat', 'Cuisine'); await va('#/outils'); await va('#/taches');
  verifie(await vals('#etext', '#ecat') === 'Gaz plein|Cuisine', 'modification perdue en quittant la page');
  await ferme('#/taches'); verifie(await vals('#etext', '#ecat') === 'Gaz plein|Cuisine', 'modification perdue à la fermeture');
  verifie((await lit('todos')).find(x => x.id === 'a').text === 'Gaz', 'modification enregistrée toute seule');
  await appuie('#tcancel'); await ferme('#/taches'); verifie(await val('#etext') === undefined && await saisies() === '', 'modification annulée, mais revenue');
  await appuie('[data-tedit="a"]'); verifie(await val('#etext') === 'Gaz', 'modification annulée, mais proposée de nouveau');
  await ecrit('#etext', 'Gaz neuf'); await envoie('#tedit'); verifie((await lit('todos')).find(x => x.id === 'a').text === 'Gaz neuf' && await saisies() === '', 'modification gardée après « Enregistrer »');
  await appuie('[data-v="done"]'); await appuie('[data-tedit="b"]'); await ecrit('#etext', 'Faite bis'); await ferme('#/taches'); verifie(await val('#etext') === 'Faite bis', 'modification d\'une tâche faite perdue à la fermeture');
  await appuie('[data-del]'); await appuie('[data-del]'); verifie(!(await lit('todos')).some(x => x.id === 'b') && await saisies() === '', 'saisie gardée après la suppression');
  await js(`store.set('saisiesEnCours', { 'tedit:zz': { etext: 'fantôme' } })`); await ferme('#/taches'); verifie(await val('#etext') === undefined && (await lit('todos')).every(x => x.text !== 'fantôme') && await saisies() === '', 'saisie d\'une tâche disparue');
  await js(`localStorage.removeItem('todos'); localStorage.removeItem('saisiesEnCours')`);
});

await essai('saisies du calendrier', async () => {
  const jour = async d => { await js(`document.querySelector('.cday[data-d="${d}"]') || document.querySelector('#cnext').click()`); await appuie(`.cday[data-d="${d}"]`); };
  await js(`localStorage.setItem('events', JSON.stringify([{ id: 'e', date: '${dans(2)}', time: '08:00', rem: '15', title: 'Marché' }]))`); await ouvre('#/calendrier');
  await jour(dans(1)); await ecrit('#ctitle', 'Vaccin'); await ecrit('#ctime', '10:15'); await ecrit('#crem', '1440');
  await va('#/outils'); await va('#/calendrier'); verifie(await vals('#ctitle', '#ctime', '#crem') === 'Vaccin|10:15|1440', 'nouvel événement : saisie perdue en quittant la page');
  await ferme('#/calendrier'); verifie(await vals('#ctitle', '#ctime', '#crem') === 'Vaccin|10:15|1440', 'nouvel événement : saisie perdue à la fermeture');
  verifie(await js(`document.querySelector('.cday.sel').dataset.d`) === dans(1), 'nouvel événement : jour choisi perdu');
  verifie((await lit('events')).length === 1, 'saisie devenue un événement toute seule');
  await envoie('#cadd'); const n = (await lit('events')).find(x => x.title === 'Vaccin');
  verifie(n?.date === dans(1) && n.time === '10:15' && n.rem === '1440' && await val('#ctitle') === '' && await saisies() === '', `événement ajouté : ${JSON.stringify(n)}`);
  await jour(dans(2)); await appuie('[data-edit="e"]'); await ecrit('#etitle', 'Marché bio'); await ecrit('#erem', '60'); await ferme('#/calendrier');
  verifie(await vals('#etitle', '#erem') === 'Marché bio|60', 'événement : modification perdue à la fermeture');
  verifie((await lit('events')).find(x => x.id === 'e').title === 'Marché', 'événement modifié tout seul');
  await appuie('#ecancel'); await ferme('#/calendrier'); verifie(await val('#etitle') === undefined && await saisies() === '', 'événement : modification annulée, mais revenue');
  await jour(dans(2)); await appuie('[data-edit="e"]'); await ecrit('#etitle', 'Marché bio'); await envoie('#cedit'); verifie((await lit('events')).find(x => x.id === 'e').title === 'Marché bio' && await saisies() === '', 'événement : saisie gardée après « Enregistrer »');
  await js(`localStorage.removeItem('events'); localStorage.removeItem('saisiesEnCours')`);
});

// Données fictives, pour la suite.
const DONNEES = { notes: [{ id: 'n1', title: 'Portail', body: 'été "4821"', cat: 'Maison', at: 1700000000000 }], todos: [{ id: 't1', text: 'Kit', cat: '', due: dans(2), done: false, at: 1 }], events: [{ id: 'e1', date: dans(2), time: '09:00', rem: '0', title: 'Exercice' }] };
const pose = () => js(`Object.entries(${JSON.stringify(DONNEES)}).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)))`);
const intactes = async () => await js(`JSON.stringify(['notes', 'todos', 'events'].map(k => localStorage.getItem(k)))`) === JSON.stringify(Object.values(DONNEES).map(v => JSON.stringify(v)));

await essai('recherche, export et import', async () => {
  await pose(); await ouvre('#/');
  await ecrit('#q', 'calendrier'); verifie(await js(`H.patiente(() => document.querySelector('#results a[href="#/calendrier"]'))`).then(() => js(`!!document.querySelector('#results a[href="#/calendrier"]')`)), 'Calendrier introuvable par la recherche');
  await va('#/sauvegarde'); await appuie('#bkexp');
  verifie(await js(`['notes', 'todos', 'events'].every(k => JSON.parse(sessionStorage.getItem('__copie'))[k] === localStorage.getItem(k))`), 'export : carnet absent ou modifié');
  await js(`['notes', 'todos', 'events'].forEach(k => localStorage.setItem(k, '[]')); sessionStorage.removeItem('__rap')`);
  await appuie('#bkimp'); await js(`H.attend(() => document.querySelector('#bkgo'), 'résumé de la sauvegarde')`); await appuie('#bkgo'); verifie(!await intactes(), 'import sans confirmation');
  await appuie('#bkgo'); await ouvre('#/calendrier');
  verifie(await intactes() && (await rappels()).some(x => x.id === 'e1'), 'import : données ou rappel non retrouvés');
});

await essai('module absent, puis revenu', async () => {
  await js(`sessionStorage.removeItem('__rap')`);
  await cdp('Network.setBlockedURLs', { urls: ['*/app-carnet.js'] });
  for (const h of ['#/notes', '#/note?id=n1', '#/note?id=new', '#/taches', '#/calendrier']) {
    await ouvre(h);
    const v = await js(`[document.querySelector('#title').textContent, document.querySelector('#content').textContent, document.querySelectorAll('#content input, #content textarea, #content form').length]`);
    verifie(v[0] === 'Page indisponible' && v[1].includes('restent enregistrés sur ce téléphone') && !v[2], `module absent, ${h} : ${JSON.stringify(v)}`);
  }
  verifie((await rappels()).some(x => x.id === 'e1'), 'module absent : rappel du calendrier oublié');
  await va('#/'); verifie(await js(`/Exercice/.test(document.querySelector('#dash').textContent) && /Kit/.test(document.querySelector('#dash').textContent)`), 'module absent : accueil sans agenda ni tâches');
  await va('#/stock'); await va('#/sauvegarde'); await appuie('#bkexp');
  verifie(await js(`JSON.parse(sessionStorage.getItem('__copie')).notes === localStorage.getItem('notes')`), 'module absent : export sans les notes');
  verifie(await intactes(), 'module absent : données modifiées');
  await cdp('Network.setBlockedURLs', { urls: [] });
  await ouvre('#/notes'); verifie((await texte()).includes('Portail') && await intactes(), 'module revenu : notes non retrouvées');
  await va('#/taches'); verifie((await texte()).includes('Kit'), 'module revenu : tâches non retrouvées');
});

await fermer();
if (controles < 70) echecs.push(`${controles} contrôles seulement : test à adapter`);
console.log(echecs.length ? `ÉCHEC\n  ${echecs.join('\n  ')}` : `OK : ${controles} contrôles`);
process.exit(echecs.length ? 1 : 0);
