// Stock : données de l'utilisateur, ouvertes comme sur le téléphone, avec de vrais rechargements :
// node tools/test-stock.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome, 9353 par défaut]
// Ajouter, modifier, supprimer, quantités et dates ; codes-barres connu, inconnu, hors ligne ; viseur, caméra refusée ; ajout en
// cours repris ; rappels ; recherche ; tableau ; export et import ; module absent, puis revenu : rien n'est perdu ni écrit.
import { ouvrirChrome, recharger } from './harnais.mjs';
import { IMPORT_SIMULE } from './import-simule.mjs';

const [port = '8377', debugPort = '9353'] = process.argv.slice(2);
const PAGE = `http://localhost:${port}/index.html`;
const echecs = [];
let controles = 0;
const verifie = (vrai, quoi) => { controles++; if (!vrai) echecs.push(quoi); };

const c = await ouvrirChrome(Number(debugPort)), { cdp, js, fermer } = c;
await cdp('Page.enable');
await cdp('Network.enable');
// Ponts Android simulés, dont l'état survit aux rechargements (sessionStorage). __appels : ce que la page demande à Android.
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `window.__err = []; addEventListener('error', e => { if (e.message) __err.push(e.message); }); addEventListener('unhandledrejection', e => __err.push(String(e.reason)));
  try { if (!localStorage.getItem('welcomed')) { localStorage.setItem('welcomed', 'true'); localStorage.setItem('langue', '"fr"'); } } catch (e) {}
  window.__appels = []; window.__lu = ''; window.__date = ''; window.__net = true;
  window.Maint = { online: () => __net };
  window.Rappels = { set: j => sessionStorage.setItem('__rap', j) };
  window.Produits = { chercher: k => __appels.push('chercher ' + k) };
  window.OCR = { photo: () => __appels.push('photo'), gallery: () => __appels.push('galerie'), prete: () => false, barcode: () => __lu, lireCode: () => '', matrice: () => __date, charger: () => true, image: () => { __appels.push('image'); return 'AAAA'; } };
  window.Impression = { exportFichier: (b, n, m) => { window.__xlsx = [b, n, m]; }, print: x => __appels.push('imprimer ' + x) };
  window.Sauvegarde = { folder: () => '', last: () => 0, message: () => '', export: j => sessionStorage.setItem('__copie', j), pick: () => onBackup('import:1'), loaded: () => JSON.stringify({ date: Date.now(), local: JSON.parse(sessionStorage.getItem('__copie')) }), ${IMPORT_SIMULE}, auto() {}, chooseFolder() {} };
  if (sessionStorage.getItem('__viseur')) window.Viseur = { ouvrir: m => { __appels.push('viseur ' + m); return true; }, cadre() {}, fermer: () => __appels.push('fermer'), torche() {}, focus() {}, image: () => 'AAAA', photo: () => setTimeout(() => onViseur({ type: 'photo', ok: false })), resultat: () => 'null' };
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => { __appels.push('camera'); return Promise.reject(new DOMException('refus', 'NotAllowedError')); };` });
const ouvre = hash => recharger(c, PAGE + hash, `typeof store === 'object' && document.querySelector('.bottomnav .on')`);
const va = h => js(`H.va(${JSON.stringify(h)})`);
const lit = k => js(`JSON.parse(localStorage.getItem('${k}') || 'null')`);
const ecrit = (s, v) => js(`(() => { const e = document.querySelector('${s}'); e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
const appuie = s => js(`document.querySelector(${JSON.stringify(s)}).click()`);
const dansFeuille = x => js(`H.attend(() => [...document.querySelectorAll('.modal button, .modal a')].find(b => b.textContent.trim() === ${JSON.stringify(x)}), ${JSON.stringify(x)}).then(b => { b.click(); return H.pause(400); })`);
const envoie = s => js(`document.querySelector('${s}').requestSubmit()`);
const val = s => js(`(document.querySelector('${s}') || {}).value`);
const texte = () => js(`document.querySelector('#content').textContent`);
const titre = () => js(`document.querySelector('#title').textContent`);
const la = s => js(`!!document.querySelector(${JSON.stringify(s)})`);
const attend = async (cond, quoi) => verifie(await js(`H.patiente(() => ${cond})`), quoi);
const rappels = async () => (await js(`JSON.parse(sessionStorage.getItem('__rap') || '[]')`)).filter(r => /^stock-/.test(r.id));
const dans = j => { const d = new Date(); d.setDate(d.getDate() + j); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const tape = d => d.split('-').reverse().join('');
const heure = d => js(`(() => { const [y, m, j] = '${d}'.split('-').map(Number); return new Date(y, m - 1, j).getTime() - 7 * 864e5 + 9 * 3600e3; })()`);
const essai = async (nom, f) => { try { await f(); } catch (e) { verifie(false, `${nom} : ${e.message}`); } const e = await js('__err.splice(0)').catch(() => []); verifie(!e.length, `${nom}, erreurs : ${e.join(' ; ')}`); };
const D1 = dans(40), D2 = dans(60), CONNU = '3017620422003', INCONNU = '3256228975041';

await essai('ajout à la main', async () => {
  await ouvre('#/stock');
  verifie((await texte()).includes('Stock vide'), 'stock neuf : « Stock vide » attendu');
  await appuie('#skadd');
  await attend(`__appels.join() === 'camera,photo'`, 'caméra refusée : appareil photo d\'Android non demandé');
  verifie(!await la('.viseur') && await la('#skcode'), 'caméra refusée : viseur encore ouvert ou étape perdue');
  await appuie('#sknext'); await appuie('#sknext'); await envoie('#skform');
  verifie(await lit('stock') === null, 'produit sans nom enregistré');
  await ecrit('#skn', 'Riz <b>été</b>'); await ecrit('#skd', '99'); await envoie('#skform');
  verifie(await lit('stock') === null, 'date incomplète enregistrée');
  await ecrit('#skd', tape(D1)); await ecrit('#skq', '3'); await appuie('[data-fc="Conserves"]'); await envoie('#skform');
  const l = await lit('stock');
  verifie(l?.length === 1 && l[0].nom === 'Riz <b>été</b>' && l[0].dlc === D1 && l[0].qte === 3 && l[0].cat === 'Conserves' && l[0].code === '' && Object.keys(l[0]).sort().join() === 'at,cat,code,dlc,id,nom,qte', `lot : ${JSON.stringify(l)}`);
  verifie(await lit('stockEnCours') === null, 'ajout terminé, mais gardé en cours');
  const r = await rappels();
  verifie(r.length === 1 && r[0].id === `stock-${D1}` && r[0].at === await heure(D1) && r[0].title === 'Stock' && r[0].text.includes('Riz'), `rappel : ${JSON.stringify(r)}`);
});

await essai('même produit, modification, quantités, suppression', async () => {
  const ajoute = async (nom, d, q) => { await appuie('#skadd'); await appuie('#sknext'); await appuie('#sknext'); await ecrit('#skn', nom); await ecrit('#skd', tape(d)); await ecrit('#skq', q); await envoie('#skform'); };
  await ajoute('Riz <b>été</b>', D1, '2');
  verifie((await lit('stock')).length === 1 && (await lit('stock'))[0].qte === 5, 'même produit, même date : quantités non additionnées');
  await ajoute('Miel', D2, '1');
  const [riz, miel] = await lit('stock');
  await appuie(`[data-produit="${riz.id}"]`); await dansFeuille('Modifier');
  await ecrit('#skn', 'Riz long'); await ecrit('#skd', tape(D2)); await appuie('#skm'); await envoie('#skform');
  let l = await lit('stock');
  verifie(l[0].id === riz.id && l[0].at === riz.at && l[0].nom === 'Riz long' && l[0].dlc === D2 && l[0].qte === 4, `modification : ${JSON.stringify(l[0])}`);
  verifie((await rappels()).map(r => r.id).join() === `stock-${D2}`, 'rappel non déplacé avec la date');
  await appuie(`[data-produit="${riz.id}"]`); await dansFeuille('En consommer un');
  verifie((await lit('stock'))[0].qte === 3, 'quantité non diminuée');
  await appuie(`[data-produit="${miel.id}"]`); await dansFeuille('En consommer un');
  l = await lit('stock'); verifie(l.length === 1 && l[0].id === riz.id, 'dernier exemplaire consommé : lot gardé');
  await appuie(`[data-produit="${riz.id}"]`); await dansFeuille('Supprimer');
  verifie((await lit('stock')).length === 1, 'supprimé sans confirmation');
  await dansFeuille('Supprimer');
  verifie((await lit('stock')).length === 0 && !(await rappels()).length, 'produit ou rappel non supprimé');
});

await essai('codes-barres', async () => {
  const code = async k => { await appuie('#skadd'); await ecrit('#skc', k); await envoie('#skcode'); };
  await ouvre('#/stock'); await code(CONNU);
  verifie(await js(`__appels.includes('chercher ${CONNU}')`), 'produit non demandé à Android');
  await js(`window.onProduit({ code: '1', nom: 'Autre' }); window.onProduit({ code: '${CONNU}', nom: 'Pâte à tartiner', marque: 'Essai', qte: '400 g', cats: ['en:sweet-spreads'] })`);
  await appuie('#sknext');
  verifie(await val('#skn') === 'Pâte à tartiner Essai 400 g' && await js(`document.querySelector('[data-fc].on')?.dataset.fc`) === 'Sucré et petit-déjeuner', `produit reconnu : ${await val('#skn')}`);
  await ecrit('#skd', tape(D1)); await envoie('#skform');
  verifie((await lit('stockBase'))[CONNU]?.nom === 'Pâte à tartiner Essai 400 g' && (await lit('stock'))[0].code === CONNU, 'code non retenu dans la base personnelle');
  await js(`__appels = []; __net = false`); await code(CONNU); await appuie('#sknext');
  verifie(await val('#skn') === 'Pâte à tartiner Essai 400 g' && !await js(`__appels.some(x => x.startsWith('chercher'))`), 'code déjà connu : non rempli hors ligne');
  await appuie('#skcancel');
  await code(INCONNU); await appuie('#sknext'); verifie(await val('#skn') === '' && (await texte()).includes('Pas de réseau'), 'code nouveau hors ligne : « Pas de réseau » attendu');
  await appuie('#skcancel'); await js('__net = true');
  // Réponse arrivée pendant la saisie : le nom tapé n'est pas remplacé.
  await code(INCONNU); await appuie('#sknext'); await ecrit('#skn', 'Tapé'); await js(`window.onProduit({ code: '${INCONNU}', nom: 'Reçu', cats: [] })`);
  verifie(await val('#skn') === 'Tapé', 'nom tapé remplacé par la réponse d\'Android');
  await appuie('#skcancel');
  await code(INCONNU); await js(`window.onProduit({ code: '${INCONNU}', absent: true })`); await appuie('#sknext'); verifie((await texte()).includes('Produit inconnu'), 'code inconnu non signalé');
  await appuie('#skcancel');
  await code(INCONNU); await js(`window.onProduit({ code: '${INCONNU}', error: 'reseau' })`); await appuie('#sknext'); verifie((await texte()).includes('Recherche impossible'), 'panne non signalée');
  await appuie('#skcancel'); verifie((await lit('stock')).length === 1, 'ajout annulé, mais enregistré');
});

await essai('viseur d\'Android', async () => {
  await js(`sessionStorage.setItem('__viseur', '1')`); await ouvre('#/stock'); await appuie('#skadd');
  verifie(await js(`__appels.includes('viseur code')`) && await la('.viseur-code'), 'viseur non ouvert');
  await va('#/outils'); verifie(!await la('.viseur') && await js(`__appels.includes('fermer')`), 'viseur resté ouvert en quittant la page');
  await va('#/stock'); await appuie('#skphoto'); await js(`window.onViseur({ type: 'pret' }); window.onViseur({ type: 'code', code: '${CONNU}' })`);
  await attend(`document.querySelector('.viseur-date')`, 'code lu : viseur de la date non ouvert');
  verifie((await lit('stockEnCours'))?.F.code === CONNU, 'code lu, mais non gardé');
  await js(`__date = ${JSON.stringify(D2.split('-').reverse().join('/'))}; window.onViseur({ type: 'pret' })`);
  await attend(`document.querySelector('#skform') && !document.querySelector('.viseur')`, 'date lue : formulaire non ouvert');
  verifie(await val('#skd') === D2.split('-').reverse().join('/') && await val('#skn') === 'Pâte à tartiner Essai 400 g', `date lue : ${await val('#skd')}`);
  await appuie('#skphoto'); await js(`window.onViseur({ type: 'erreur' })`); verifie(await js(`__appels.includes('photo')`) && !await la('.viseur'), 'viseur en erreur : appareil photo non demandé');
  // Photo revenue de l'appareil (onOCRImage, trad.js) : code DataMatrix avec sa date.
  await appuie('#skcam'); await js(`window.onViseur({ type: 'erreur' }); __lu = '01${'0' + CONNU}17${D1.slice(2).replace(/-/g, '')}'; window.onOCRImage(true)`);
  await attend(`document.querySelector('#skd')?.value === '${D1.split('-').reverse().join('/')}'`, 'photo revenue de l\'appareil non lue');
  await appuie('#skcancel'); await js(`sessionStorage.removeItem('__viseur')`);
});

await essai('ajout en cours', async () => {
  await ouvre('#/stock'); await appuie('#skadd'); await ecrit('#skc', INCONNU); await envoie('#skcode'); await va('#/outils'); await va('#/stock');
  verifie(await titre() === 'Ajouter au stock' && (await texte()).includes(INCONNU), 'ajout perdu en quittant la page');
  await cdp('Page.navigate', { url: 'about:blank' }); await ouvre('#/stock');
  verifie(await titre() === 'Ajouter au stock' && (await texte()).includes(INCONNU) && (await lit('stock')).length === 1, 'ajout en cours perdu à la fermeture');
  await js(`setTimeout(() => setLangue('en'), 20)`); await js('1').catch(() => 0); await new Promise(r => setTimeout(r, 1500)); await ouvre('#/stock');
  verifie(await js('LANGUE') === 'en' && (await texte()).includes(INCONNU), 'ajout en cours perdu au changement de langue');
  await js(`localStorage.setItem('langue', '"fr"')`); await ouvre('#/stock'); await appuie('#skcancel'); verifie(await lit('stockEnCours') === null, 'ajout annulé, mais gardé');
});

// Texte tapé dans le formulaire sans « Enregistrer » : retrouvé tel quel, jamais enregistré tout seul, oublié après « Enregistrer » ou « Annuler ».
await essai('saisie du formulaire', async () => {
  const vals = async () => (await Promise.all(['#skn', '#skd', '#skq', '#skc'].map(val))).join('|'), ferme = async () => { await cdp('Page.navigate', { url: 'about:blank' }); await ouvre('#/stock'); };
  await ouvre('#/stock'); const avant = await js(`JSON.stringify([localStorage.getItem('stock'), localStorage.getItem('stockBase')])`);
  const rien = async () => await js(`JSON.stringify([localStorage.getItem('stock'), localStorage.getItem('stockBase')])`) === avant;
  await appuie('#skadd'); await ecrit('#skc', '325622'); await va('#/outils'); await va('#/stock'); verifie(await val('#skc') === '325622', 'code tapé perdu en quittant la page');
  await ferme(); verifie(await val('#skc') === '325622', 'code tapé perdu à la fermeture');
  await appuie('#sknext'); await appuie('#sknext'); verifie(await val('#skc') === '', 'code non validé repris dans le formulaire');
  await ecrit('#skn', 'Miel "été" <b>'); await ecrit('#skd', '12/0'); await ecrit('#skq', '4'); await ecrit('#skc', '12345'); await appuie('[data-fc="Conserves"]'); await appuie('#skp');
  await va('#/outils'); await va('#/stock'); verifie(await vals() === 'Miel "été" <b>|12/0|5|12345', `formulaire perdu en quittant la page : ${await vals()}`);
  await ferme(); verifie(await vals() === 'Miel "été" <b>|12/0|5|12345' && await la('[data-fc="Conserves"].on'), `formulaire perdu à la fermeture : ${await vals()}`);
  verifie(await rien(), 'produit enregistré tout seul');
  await ecrit('#skd', tape(D2)); await ecrit('#skc', ''); await ferme(); verifie((await val('#skd')).replace(/\D/g, '') === tape(D2), 'date tapée perdue à la fermeture');
  await envoie('#skform'); const l = (await lit('stock')).find(x => x.nom.startsWith('Miel'));
  verifie(l?.dlc === D2 && l.qte === 5 && l.cat === 'Conserves' && l.code === '' && Object.keys(l).sort().join() === 'at,cat,code,dlc,id,nom,qte' && await lit('stockEnCours') === null, `produit enregistré : ${JSON.stringify(l)}`);
  await ferme(); await appuie('#skadd'); await appuie('#sknext'); await appuie('#sknext'); verifie(await vals() === '||1|', 'saisie revenue après « Enregistrer »');
  await ecrit('#skn', 'Abandon'); await appuie('#skcancel'); await ferme(); verifie(!await la('#skform') && !(await lit('stock')).some(x => x.nom === 'Abandon'), 'saisie revenue après « Annuler »');
  // Modification d'un produit : même garantie, le produit ne change qu'avec « Enregistrer ».
  await appuie(`[data-produit="${l.id}"]`); await dansFeuille('Modifier'); await ecrit('#skn', 'Miel de thym'); await ferme();
  verifie(await val('#skn') === 'Miel de thym' && (await lit('stock')).find(x => x.id === l.id).nom === l.nom, 'modification perdue, ou enregistrée toute seule');
  // Une date lue sur une photo remplace la date tapée à moitié.
  await ecrit('#skd', '01/0'); await js(`(__date = '${D1}', document.querySelector('#skphoto').click())`); await va('#/outils'); await va('#/stock'); verifie(await val('#skd') === '01/0', 'date tapée perdue après une photo sans résultat');
  await ecrit('#skc', '99'); await js(`__date = ''; __lu = '01${'0' + CONNU}17${D1.slice(2).replace(/-/g, '')}'; window.onOCRImage(true)`); await attend(`document.querySelector('#skd')?.value === '${D1.split('-').reverse().join('/')}'`, 'date de la photo non reprise après une date tapée à moitié'); verifie(await val('#skc') === CONNU, 'code de la photo non repris après un code tapé à moitié'); await ferme(); verifie((await val('#skd')) === D1.split('-').reverse().join('/'), 'date de la photo perdue à la fermeture');
  await appuie('#skcancel'); await js(`(l => localStorage.setItem('stock', JSON.stringify(l)))(JSON.parse(localStorage.getItem('stock')).filter(x => x.id !== '${l.id}'))`);
});

// Données fictives, pour la suite.
const DONNEES = { stock: [{ id: 's1', code: CONNU, nom: 'Lentilles "vertes"', cat: 'Conserves', dlc: D1, qte: 2, at: 1 }, { id: 's2', code: '', nom: 'Eau été', cat: '', dlc: '', qte: 6, at: 2 }], stockBase: { [CONNU]: { nom: 'Lentilles "vertes"', cat: 'Conserves' } }, stockVue: 'cat' };
const intactes = async () => await js(`JSON.stringify(['stock', 'stockBase', 'stockVue'].map(k => localStorage.getItem(k)))`) === JSON.stringify(Object.values(DONNEES).map(v => JSON.stringify(v)));

await essai('recherche, tableau, export et import', async () => {
  await js(`Object.entries(${JSON.stringify(DONNEES)}).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)))`); await ouvre('#/');
  verifie((await rappels()).some(r => r.id === `stock-${D1}`), 'rappel non programmé au démarrage');
  await ecrit('#q', 'lentilles'); await attend(`document.querySelector('#results .result[data-stockq]')`, 'produit introuvable par la recherche générale');
  await appuie('#results .result[data-stockq]'); await attend(`document.querySelector('#sq')?.value === 'lentilles'`, 'recherche non reprise dans le Stock');
  verifie(await js(`document.querySelectorAll('[data-produit]').length`) === 1, 'stock non filtré'); await ecrit('#sq', ''); verifie(await js(`document.querySelectorAll('[data-produit]').length`) === 2, 'stock encore filtré');
  await js(`MORE['/stock'][0][1](); MORE['/stock'][1][1]()`);
  verifie(await js(`(() => { const s = new TextDecoder().decode(Uint8Array.from(atob(__xlsx[0]), x => x.charCodeAt(0))); return s.startsWith('PK') && s.includes('Lentilles &quot;vertes&quot;') && s.includes('Eau été') && /^offline-stock-.*xlsx$/.test(__xlsx[1]); })()`), 'tableau Excel');
  verifie(await js(`document.querySelectorAll('.stock-print tbody td').length === 10 && __appels.some(x => x.startsWith('imprimer Offline - Stock'))`), 'impression');
  await js(`window.onExport('ok')`); verifie(await js(`document.querySelector('.toast')?.textContent === 'Tableau enregistré'`), 'réponse d\'Android (onExport) sans effet');
  await va('#/sauvegarde'); await appuie('#bkexp'); await js(`localStorage.setItem('stock', '[]'); localStorage.setItem('stockBase', '{}'); sessionStorage.removeItem('__rap')`);
  await appuie('#bkimp'); await js(`H.attend(() => document.querySelector('#bkgo'), 'résumé de la sauvegarde')`); await appuie('#bkgo'); await appuie('#bkgo'); await ouvre('#/stock');
  verifie(await intactes() && (await rappels()).length === 1, 'import : stock ou rappel non retrouvé');
});

await essai('module absent, puis revenu', async () => {
  const cours = JSON.stringify({ step: 'date', F: { code: INCONNU, nom: '', cat: '', dlc: '', qte: 1 }, cible: 'date' });
  await js(`localStorage.setItem('stockEnCours', ${JSON.stringify(cours)}); sessionStorage.removeItem('__rap')`);
  await cdp('Network.setBlockedURLs', { urls: ['*/stock.js'] });
  await ouvre('#/stock');
  verifie(await titre() === 'Page indisponible' && (await texte()).includes('Votre stock reste enregistré sur ce téléphone.') && !/Stock vide/.test(await texte()) && !await la('#skadd'), `module absent : ${await texte()}`);
  verifie((await rappels()).some(r => r.id === `stock-${D1}` && r.text.includes('Lentilles')), 'module absent : rappel de péremption oublié');
  await js(`window.onOCRImage(true); window.onProduit && onProduit({ code: '1' }); window.onViseur && onViseur({ type: 'pret' }); window.onExport && onExport('ok')`);
  verifie(!await js(`__appels.includes('image')`) && await js(`!MORE['/stock']`), 'module absent : photo consommée ou menu du Stock encore là');
  await va('#/'); await ecrit('#q', 'lentilles'); await attend(`document.querySelector('#results').textContent.trim()`, 'module absent : recherche générale en panne');
  await va('#/sauvegarde'); await appuie('#bkexp'); verifie(await js(`JSON.parse(sessionStorage.getItem('__copie')).stock === localStorage.getItem('stock')`), 'module absent : export sans le stock');
  verifie(await intactes() && await js(`localStorage.getItem('stockEnCours')`) === cours, 'module absent : données modifiées');
  await cdp('Network.setBlockedURLs', { urls: [] });
  await ouvre('#/stock'); verifie((await texte()).includes(INCONNU), 'module revenu : ajout en cours non repris');
  await appuie('#skcancel'); verifie((await texte()).includes('Lentilles') && (await texte()).includes('Eau été') && await intactes(), 'module revenu : stock non retrouvé');
});

await fermer();
if (controles < 72) echecs.push(`${controles} contrôles seulement : test à adapter`);
console.log(echecs.length ? `ÉCHEC\n  ${echecs.join('\n  ')}` : `OK : ${controles} contrôles`);
process.exit(echecs.length ? 1 : 0);
