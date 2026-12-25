// Français encore visible dans l'application en anglais :
// node tools/francais-visible.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome] [--etat=donnees|alerte|vide|erreur] [--chapitres]
// Ouvre chaque page en anglais et relève les textes visibles (et les libellés pour lecteurs d'écran) où il reste un mot français.
// Un texte marqué lang="fr" est un original officiel montré exprès : il n'est pas relevé.
// donnees : réponses enregistrées des services ; alerte : les mêmes, avec les niveaux et les phénomènes les plus graves ;
// vide : première ouverture ; erreur : aucun réseau et tous les téléchargements en échec. --chapitres : fiches et guide aussi.
// Les écarts sont à trier à la main : texte oublié, texte officiel, nom propre ou donnée de l'utilisateur.
import { ouvrirApp, demoAnglais, DEMO, HEURE_CAPTURES } from './harnais.mjs';

const option = n => (process.argv.find(a => a.startsWith(`--${n}`)) || '').split('=')[1];
const [port = '8377', debug = '9345'] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const etat = option('etat') || 'donnees', chapitres = process.argv.includes('--chapitres');
const demo = etat === 'vide' || etat === 'erreur' ? { welcomed: true } : demoAnglais(DEMO(Date.parse(HEURE_CAPTURES)));
const app = await ouvrirApp({ port, debugPort: Number(debug), heure: HEURE_CAPTURES, langue: 'en', demo });
const prepare = {
  donnees: `for (const f of ['obsDownload', 'risqDownload', 'resDownload', 'antDownload']) { try { w.eval(f + '()'); } catch (e) {} } await dors(4000);`,
  vide: `w.Donnees.read = () => ''; w.Donnees.info = () => '{}'; w.Meteo.load = () => ''; w.Lieux.data = () => ''; w.Lieux.meta = () => ''; w.Rates.load = () => ''; w.Track.list = () => '[]'; w.Baro.data = () => '{}';`,
}[etat === 'donnees' || etat === 'alerte' ? 'donnees' : 'vide'];
const alerte = `{ const s = w.eval("store.get('obs', null)");
  s.vigieau = { ...s.vigieau, lvl: 3, label: 'Crise' };
  s.meteo = { ...s.meteo, dep: 4, dep1: 3, fra: 4, phen: [['Vent violent', 4], ['Pluie-inondation', 3], ['Orages', 3], ['Crues', 3], ['Neige-verglas', 2], ['Canicule', 4], ['Grand froid', 2], ['Avalanches', 3], ['Vagues-submersion', 4]] };
  s.crues = { ...s.crues, near: [['La Seine à Paris', 3, 4000, '7'], ['La Marne', 2, 9000, '7']], count: [100, 5, 2, 1] };
  if (s.ecowatt) s.ecowatt = s.ecowatt.map(([d], i) => [d, i % 4]);
  w.__s = s; w.eval("store.set('obs', window.__s)"); }`;
const panne = `w.Maint.online = () => false; w.Donnees.fetch = (id, l) => setTimeout(() => w.onDonnees && w.onDonnees(id, Object.fromEntries(JSON.parse(l).map(([n]) => [n, 'erreur']))), 20);
  w.__toasts = []; const suit = () => w.document.querySelectorAll('.toast').forEach(x => w.__toasts.push(x.textContent)); w.setInterval(suit, 50);
  for (const f of ['obsDownload', 'risqDownload', 'resDownload', 'antDownload', 'placesDownload', 'fuelDownload']) { try { w.eval(f + '()'); } catch (e) {} await dors(200); }`;
await app.js(`(async () => { const w = __w, dors = ms => new Promise(r => setTimeout(r, ms)); ${prepare} ${etat === 'alerte' ? alerte : ''} ${etat === 'erreur' ? panne : ''}
  const EN = w.eval('TEXTES_EN');
  // Mots français sans équivalent écrit pareil en anglais.
  const MOTS = /(?:^|[^\\p{L}])(?:le|la|les|des|du|de|une|un|est|sont|dans|pour|avec|sur|sous|sans|vous|votre|vos|aucune?s?|pas|ou|et|au|aux|par|ne|ce|cette|il|elle|qui|que|heures?|jours?|depuis|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|eau|feu|carte|ville|réseau|météo|données?|télécharger|sauf|interdi\\w*|(?:[dlnsj]|qu)['’]\\p{L}+)(?=[^\\p{L}]|$)/iu;
  w.__releve = () => {
    const l = [], d = w.document, vu = e => { const r = e.getClientRects(); return r.length && w.getComputedStyle(e).visibility !== 'hidden'; };
    const ajoute = (x, e) => { x = (x || '').replace(/\\s+/g, ' ').trim(); if (!x || e.closest('[lang=fr], script, style, #boot')) return;
      if (MOTS.test(x) || (Object.hasOwn(EN, x) && EN[x] !== x && !Object.values(EN).includes(x)) || /[àâçèêëîïôùûœ]/i.test(x)) l.push(x); };
    const p = d.createTreeWalker(d.body, 4);
    for (let n; (n = p.nextNode());) if (n.data.trim() && vu(n.parentElement)) ajoute(n.data, n.parentElement);
    d.querySelectorAll('[aria-label], [placeholder], [title], [alt]').forEach(e => { if (vu(e)) for (const a of ['aria-label', 'placeholder', 'title', 'alt']) ajoute(e.getAttribute(a), e); });
    return [...new Set(l)];
  }; })()`);
const routes = await app.js(`[...new Set([${chapitres ? `...Object.keys(__w.eval('TITLE')).map(k => '#/c/' + k)` : `'#/', ...Object.keys(__w.eval('TOOLS')).map(k => '#' + k), '#/?q=eau', '#/manuel', '#/note?id=new', '#/note?id=n1', '#/trace?id=k1', '#/aller?lat=48.85&lon=2.36&n=Test', '#/suivre?id=k1', '#/carte?c=Station-service', '#/ressources?c=Rivi%C3%A8re%20ou%20canal',
  ...['elec', 'carbu', 'eau', 'meteo', 'alim'].map(d => '#/observatoire?d=' + d)`}])]`);
const vus = new Map();
for (const r of routes) {
  const l = await app.js(`(async () => { const w = __w, dors = ms => new Promise(r => setTimeout(r, ms)); w.document.querySelectorAll('.modal').forEach(m => m.remove());
    w.location.hash = '#/__'; await dors(30); w.location.hash = ${JSON.stringify(r)}; await dors(${chapitres ? 90 : 350}); w.document.querySelectorAll('details').forEach(x => { x.open = true; }); return w.__releve(); })()`);
  for (const x of l) vus.set(x, [...(vus.get(x) || []), r]);
}
const messages = etat === 'erreur' ? await app.js('[...new Set(__w.__toasts || [])]') : [];
const erreurs = await app.js('__errors.slice()');
await app.fermer();
for (const [x, p] of vus) console.log(`${p.length > 3 ? `${p.length} pages (${p[0]}…)` : p.join(' ')} | ${x.slice(0, 200)}`);
if (messages.length) console.log(`Messages : ${messages.map(x => x.slice(0, 120)).join(' ¦ ')}`);
console.log(`${routes.length} pages (${etat}), ${vus.size} textes à trier${erreurs.length ? `, erreurs : ${erreurs.join(' ; ')}` : ''}`);
process.exit(erreurs.length ? 1 : 0);
