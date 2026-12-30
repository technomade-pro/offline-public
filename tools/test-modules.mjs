// Fichiers chargés en modules (type="module" dans index.html), ouverts comme sur le téléphone, sans le cadre des autres tests :
// node tools/test-modules.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome, 9350 par défaut]
// Ouverture directe des pages d'un module, conversions, morse avec son, exercices ; module absent ; ancienne adresse (file:).
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ouvrirChrome, recharger, root } from './harnais.mjs';
import { modulesPage } from './sources-app.mjs';

const [port = '8377', debugPort = '9350'] = process.argv.slice(2);
const HTTP = `http://localhost:${port}/index.html`, FICHIER = pathToFileURL(path.join(root, 'app/src/main/assets/www/index.html')).href;
const PAGES = [['#/conversion', 'Conversion', '#cres'], ['#/morse', 'Morse', '.mcell'], ['#/lsf', 'Langue des signes', '.lsf-grid img'],
  ['#/notes', 'Carnet', 'a[href="#/note?id=new"]'], ['#/note?id=new', 'Nouvelle note', '#nbody'], ['#/taches', 'Carnet', '#tadd'], ['#/calendrier', 'Calendrier', '.cday'], ['#/stock', 'Stock', '#skadd'], ['#/meteo', 'Météo', '#wxget'], ['#/trajet', 'Météo', '#rgo'], ['#/calculatrice', 'Calculatrice', '.ckey'], ['#/sonometre', 'Sonomètre', '#sdb'], ['#/luxmetre', 'Luxmètre', '#lux'], ['#/niveau', 'Niveau à bulle', '#bubble'], ['#/podometre', 'Podomètre', '#pgo'], ['#/antennes', 'Satellites et antennes', '#cells'], ['#/satellites', 'Satellites et antennes', '#satbox'], ['#/ciel', 'Ciel', '#ciel canvas'], ['#/technomade', 'Offline', '#avist'], ['#/documents', 'Mes documents', '#docpick'], ['#/traduction', 'Traduction', '#trq'], ['#/vitesse', 'Vitesse', '#vz'], ['#/tuiles', 'Tableau de bord', '.ordre-r'], ['#/radio', 'Radio', '#rdep'], ['#/partager', 'Partager l\'application', '.qr'], ['#/sauvegarde', 'Sauvegarde', '#bkexp'], ['#/risques', 'Risques', '#dget'], ['#/ressources?c=Source', 'Source', '#dget'], ['#/observatoire', 'Veille nationale', '#dget'], ['#/carburants', 'Carburants', '#dget'], ['#/tout', 'Tout télécharger', '.empty'], ['#/actualiser', 'Synchronisation', '#netgo'], ['#/points', 'Mes parcours', '#phere'], ['#/trace', 'Mes parcours', '#tgo'], ['#/aller?lat=47&lon=1&n=Lac', 'Guidage', '#gdist'], ['#/map-dl', 'Cartes', '.cacc']];
const echecs = [];
let controles = 0;
const verifie = (vrai, quoi) => { controles++; if (!vrai) echecs.push(quoi); };

const c = await ouvrirChrome(Number(debugPort)), { cdp, js, fermer } = c;
await cdp('Page.enable');
await cdp('Network.enable');
// Posé avant les scripts de la page : erreurs, sons démarrés et arrêtés, taux de change enregistrés.
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `window.__err = []; addEventListener('error', e => { if (e.message) __err.push(e.message); }); addEventListener('unhandledrejection', e => __err.push(String(e.reason)));
  window.__sons = [0, 0]; const O = OscillatorNode.prototype, a = O.start, z = O.stop; O.start = function (...x) { __sons[0]++; return a.apply(this, x); }; O.stop = function (...x) { __sons[1]++; return z.apply(this, x); };
  try { localStorage.setItem('welcomed', 'true'); localStorage.setItem('langue', '"fr"'); } catch (e) {}
  window.Rates = { charge: '', demandes: 0, load: () => Rates.charge, refresh: () => { Rates.demandes++; } };` });
const ouvre = (base, hash) => recharger(c, base + hash, `typeof store === 'object' && document.querySelector('.bottomnav .on')`);
const erreurs = async ou => { const e = await js('__err.splice(0)'); verifie(!e.length, `${ou} : ${e.join(' ; ')}`); };

// ---------- Ouverture directe, puis changement de page et retour ----------
async function pages(base, ou) {
  for (const [hash, titre, repere] of PAGES) {
    await ouvre(base, hash);
    const r = await js(`[document.querySelector('#title').textContent, document.querySelectorAll('#content ${repere}').length]`);
    verifie(r[0] === titre && r[1] > 0, `${ou}, ouverture directe de ${hash} : ${JSON.stringify(r)}`);
    await js(`H.va('#/outils').then(() => H.va(${JSON.stringify(hash)}))`);
    verifie(await js(`document.querySelectorAll('#content ${repere}').length > 0`), `${ou}, retour sur ${hash}`);
    await erreurs(`${ou}, ${hash}`);
  }
}
await pages(HTTP, 'module');
const visibles = nom => js(`typeof ${nom}`);
for (const nom of ['ratesBusy', 'convKind', 'UNITS', 'MORSE', 'morseSeq', 'currencyUnits', 'noteFilter', 'todoEdit', 'calDay', 'REMS', 'stockF', 'stockCam', 'STOCK_CATS', 'crc32', 'pad2', 'wxSel', 'trip', 'drawWeather', 'drawBaro', 'placeHandler', 'carteSupprimer', 'routeProject', 'navEta', 'statsGrid', 'toGpx', 'parseCoords', 'toutTimer', 'toutRenderFile', 'VIGI_COL', 'vigiSvg', 'NUCLEAR', 'ICPE_GROUPES', 'BACKUP_PARTS', 'BACKUP_KEYS', 'SHARE_URL', 'DEPTS', 'setPims', 'vitStats', 'haversine', 'tradDe', 'ocrTrie', 'docFiltre', 'lirePdfs', 'voixLire', 'voixGen', 'TECHNO_MAIL', 'technoAvis', 'arStream', 'PLANETES', 'planetEq', 'starColor', 'SAT_ORIGIN', 'pedoDist', 'soundStart', 'SOUND_LEVELS', 'fmtLux', 'calcEval', 'calcExpr']) verifie(await visibles(nom) === 'undefined', `${nom} devrait être privé`);
for (const nom of ['renderConvert', 'renderMorse', 'renderLsf', 'onRates', 'toneOn', 'renderNotes', 'renderNote', 'renderTodos', 'renderCalendar', 'syncReminders', 'renderStock', 'stockImage', 'stockExport', 'stockPrint', 'stockRechercheHtml', 'onProduit', 'onViseur', 'onExport', 'stockReminders', 'renderWeather', 'renderRoute', 'onPlaces', 'onWeather', 'onWeatherMany', 'cities', 'homeStats']) verifie(await visibles(nom) === 'function', `${nom} devrait être visible`);

// ---------- Conversions : une par grandeur, résultats calculés à la main ----------
await ouvre(HTTP, '#/conversion');
const grandeur = k => js(`document.querySelector('.note-cats [data-k="${k}"]').click()`);
const convertit = (v, de, vers) => js(`(() => { const e = (s, x, n) => { const q = document.querySelector(s); q.value = x; q.dispatchEvent(new Event(n)); };
  e('#cfrom', ${JSON.stringify(de)}, 'change'); e('#cto', ${JSON.stringify(vers)}, 'change'); e('#cv', ${JSON.stringify(v)}, 'input'); return document.querySelector('#cres').textContent.replace(/\\s/g, ' '); })()`);
for (const [k, v, de, vers, attendu] of [['Longueur', '1', 'mille marin', 'km', '1,852'], ['Masse', '2,5', 'livre', 'g', '1 133,98'], ['Volume', '1', 'gallon US', 'L', '3,7854'],
  ['Température', '100', '°C', '°F', '212'], ['Vitesse', '10', 'm/s', 'km/h', '36'], ['Surface', '3', 'hectare', 'm²', '30 000'], ['Pression', '1', 'atm', 'hPa', '1 013,25']]) {
  await grandeur(k);
  const r = await convertit(v, de, vers);
  verifie(r === attendu, `${k} : ${v} ${de} = ${r} ${vers}, attendu ${attendu}`);
}
await js(`document.querySelector('#cswap').click()`);
verifie(await js(`document.querySelector('#cfrom').value === 'hPa' && document.querySelector('#cto').value === 'atm'`), 'unités non inversées');
// Monnaie : demande des taux, réponse d'Android (onRates), puis conversion ; et panne de réseau.
await grandeur('Monnaie');
await js(`document.querySelector('#rget').click()`);
verifie(await js(`Rates.demandes === 1 && document.querySelector('#rget').disabled`), 'taux non demandés');
await js(`Rates.charge = JSON.stringify({ date: '2026-12-28', rates: { USD: 1.25, GBP: 0.8 } }); window.onRates && onRates({ date: '2026-12-28' })`);
verifie(await js(`!document.querySelector('#rget').disabled`), 'réponse d\'Android (onRates) sans effet');
const taux = await convertit('10', 'EUR', 'USD');
verifie(taux === '12,5', `Monnaie : 10 EUR = ${taux} USD, attendu 12,5`);
await js(`window.onRates && onRates({ error: true })`);
verifie(await js(`!document.querySelector('#rerr').hidden`), 'panne de réseau non signalée');
await erreurs('conversions');

// ---------- Morse : son, arrêt, traduction, exercice ----------
await ouvre(HTTP, '#/morse');
await js(`document.querySelector('.mcell[data-c="..."]').click()`);
verifie(await js(`H.patiente(() => __sons[0] === 3 && __sons[1] === 3)`), 'S (trois points) : trois sons attendus');
await js(`document.querySelector('.mcell[data-c="-----"]').click()`);
await js(`H.patiente(() => __sons[0] > 3)`);
await js(`H.va('#/outils')`);
verifie(await js(`(async () => { const n = __sons[0]; await H.pause(700); return __sons[0] === n && __sons[1] === n; })()`), 'le son continue après avoir quitté la page');
await js(`H.va('#/morse')`);
await js(`document.querySelector('[data-m="translate"]').click()`);
const traduit = v => js(`(() => { const e = document.querySelector('#min'); e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input')); return document.querySelector('#mout').textContent; })()`);
const enMorse = await traduit('ET'), enTexte = await traduit('... --- ...');
verifie(enMorse === '•   —' && enTexte === 'SOS', `traduction en morse : ${enMorse} ; ${enTexte}`);
// Exercices du morse et de la langue des signes : bonne réponse, puis question suivante.
const exercice = async (page, reponse, suivant) => {
  const r = await js(`(() => { const d = document, a = ${reponse}, b = d.querySelector('[data-o="' + a + '"]'); if (!b) return 'sans la bonne réponse'; b.click();
    if (!b.classList.contains('on') || d.querySelector('.quiz .hsub').textContent !== '1 / 1') return 'réponse non comptée';
    d.querySelector('${suivant}').click(); return d.querySelectorAll('[data-o]').length === 4 && !d.querySelector('[data-o].on') ? '' : 'pas de question suivante'; })()`);
  verifie(!r, `exercice ${page} : ${r}`);
};
await js(`document.querySelector('[data-m="quiz"]').click()`);
// Lettre jouée, retrouvée par les durées du son : 90 ms par point, 270 ms par trait.
const jouee = await js(`(async () => { const vrai = toneOn, t = []; let d = 0; window.toneOn = on => { if (on) d = performance.now(); else if (d) { t.push(performance.now() - d); d = 0; } };
  document.querySelector('#mplay').click(); let n = -1; while (n !== t.length || d) { n = t.length; await H.pause(500); } window.toneOn = vrai; return t.map(x => x > 180 ? '-' : '.').join(''); })()`);
await js(`document.querySelector('[data-m="table"]').click()`);
const lettre = await js(`[...document.querySelectorAll('.mcell')].find(b => b.dataset.c === ${JSON.stringify(jouee)})?.querySelector('b').textContent || ''`);
await js(`document.querySelector('[data-m="quiz"]').click()`);
await exercice('morse', JSON.stringify(lettre), '#mnext');
await js(`H.va('#/lsf')`);
await js(`document.querySelector('[data-m="spell"]').click()`);
verifie(await js(`(() => { const e = document.querySelector('#lin'); e.value = 'Été'; e.dispatchEvent(new Event('input')); return [...document.querySelectorAll('#lout figcaption')].map(x => x.textContent).join('') === 'ETE'; })()`), 'mot épelé en langue des signes');
await js(`document.querySelector('[data-m="quiz"]').click()`);
await exercice('langue des signes', `d.querySelector('#lsfq img').alt`, '#lnext');
await erreurs('morse et langue des signes');

// ---------- Module qui ne se charge pas : message sur ses pages, le reste marche ----------
await cdp('Network.setBlockedURLs', { urls: modulesPage().map(f => `*/${f}`) });
await ouvre(HTTP, '#/morse');
for (const [hash] of PAGES) {
  await js(`H.va('#/outils').then(() => H.va('${hash}'))`);
  verifie(await js(`document.querySelector('#title').textContent === 'Page indisponible' && document.querySelector('#content').textContent.includes('rouvrez-le')`), `module absent : pas de message sur ${hash}`);
}
await js(`H.va('#/lampe')`);
verifie(await js(`document.querySelector('#content').textContent.trim().length > 0`), 'module absent : la page Lampe est vide');
await js(`H.va('#/')`);
verifie(await js(`document.querySelectorAll('#toc .tile').length > 0`), 'module absent : accueil vide');
await erreurs('module absent');
await cdp('Network.setBlockedURLs', { urls: [] });

// ---------- Ancienne adresse : modules refusés par le navigateur, scripts classiques à la place ----------
await pages(FICHIER, 'ancienne adresse');

await fermer();
if (controles < 200) echecs.push(`${controles} contrôles seulement : test à adapter`);
console.log(echecs.length ? `ÉCHEC\n  ${echecs.join('\n  ')}` : `OK : ${controles} contrôles, modules : ${modulesPage().join(', ')}`);
process.exit(echecs.length ? 1 : 0);
