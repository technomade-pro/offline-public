// Météo : pages Météo et Météo du trajet, avec les réponses de Weather.java simulées et de vrais rechargements :
// node tools/test-meteo.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome, 9354 par défaut]
// Normal ; hors ligne avec et sans données gardées ; réponse incomplète, reçue ou déjà gardée ; délai dépassé ; données anciennes ; position refusée ;
// villes ; temps qui change et vigilance ; trajet ; synchronisation ; module absent, puis revenu : rien n'est perdu ni rassurant à tort.
import { ouvrirChrome, recharger } from './harnais.mjs';
import { cas } from './meteo-cas.mjs';

const [port = '8377', debugPort = '9354'] = process.argv.slice(2);
const PAGE = `http://localhost:${port}/index.html`;
const echecs = [];
let controles = 0;
const verifie = (vrai, quoi) => { controles++; if (!vrai) echecs.push(quoi); };

const c = await ouvrirChrome(Number(debugPort)), { cdp, js, fermer } = c;
await cdp('Page.enable');
await cdp('Network.enable');
// Meteo simulé comme Weather.java : la prévision de ma position est gardée par Android (__prefs) seulement si elle est arrivée ;
// un échec ne répond que { error }. __appels : ce que la page demande. Le test répond lui-même (repond, plusieurs).
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `window.__err = []; addEventListener('error', e => { if (e.message) __err.push(e.message); }); addEventListener('unhandledrejection', e => __err.push(String(e.reason)));
  try { if (!localStorage.getItem('welcomed')) { localStorage.setItem('welcomed', 'true'); localStorage.setItem('langue', '"fr"'); } } catch (e) {}
  window.__appels = []; window.__net = false;
  window.Maint = { online: () => __net };
  window.Meteo = { load: () => sessionStorage.getItem('__prefs') || '', refresh: () => __appels.push('refresh'), many: (k, a, o) => __appels.push(['many', k, a, o].join(' ')), places: q => __appels.push('places ' + q) };
  window.Baro = { data: () => sessionStorage.getItem('__baro') || '{"has":false,"s":[]}' };
  window.repond = r => { if (!r.error) sessionStorage.setItem('__prefs', JSON.stringify(r)); window.onWeather && onWeather(r); };
  window.plusieurs = r => { window.onWeatherMany && onWeatherMany(r); };
  // Prévision de 7 jours : température t, code c à toute heure, sauf plus[heure à venir] = { champ: valeur }.
  window.prevision = (t, c, lat, lon, plus = {}, debut = 0) => { const p = n => String(n).padStart(2, '0'), j = new Date(); j.setHours(0, 0, 0, 0); j.setDate(j.getDate() + debut); const ici = new Date().getHours();
    const jour = i => { const d = new Date(j); d.setDate(d.getDate() + i); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }, h = Array.from({ length: 168 }, (_, i) => i), d7 = Array.from({ length: 7 }, (_, i) => i);
    const v = (k, x) => h.map(i => k in (plus[i - ici] || {}) ? plus[i - ici][k] : x);
    return { latitude: lat, longitude: lon, hourly: { time: h.map(i => jour(Math.floor(i / 24)) + 'T' + p(i % 24) + ':00'), temperature_2m: v('t', t), apparent_temperature: v('r', t - 2), weather_code: v('c', c), precipitation_probability: v('pp', 0), precipitation: v('mm', 0), wind_speed_10m: v('v', 11), wind_gusts_10m: v('g', 20) },
      daily: { time: d7.map(jour), weather_code: d7.map(() => c), temperature_2m_max: d7.map(() => t + 4), temperature_2m_min: d7.map(() => t - 4), precipitation_sum: d7.map(() => 0), precipitation_probability_max: d7.map(() => 0), wind_speed_10m_max: d7.map(() => 15), wind_gusts_10m_max: d7.map(() => 25) } }; };` });
const ouvre = hash => recharger(c, PAGE + hash, `typeof store === 'object' && document.querySelector('.bottomnav .on')`);
const va = h => js(`H.va(${JSON.stringify(h)})`);
const appuie = s => js(`document.querySelector(${JSON.stringify(s)}).click()`);
const texte = (s = '#content') => js(`(document.querySelector('${s}') || {}).textContent?.replace(/\\s+/g, ' ') || ''`);
const titre = () => js(`document.querySelector('#title').textContent`);
const la = s => js(`!!document.querySelector(${JSON.stringify(s)})`);
const appels = () => js(`__appels.splice(0)`);
const libre = () => js(`(b => !!b && !b.disabled)(document.querySelector('#wxget'))`);
const cles = () => js(`JSON.stringify(Object.keys(localStorage).filter(k => k === 'cities' || k.startsWith('wxc_')).sort().map(k => [k, localStorage.getItem(k)]).concat([sessionStorage.getItem('__prefs')]))`);
const pose = (k, v) => js(`localStorage.setItem('${k}', JSON.stringify(${v}))`);
const essai = async (nom, f) => { try { await f(); } catch (e) { verifie(false, `${nom} : ${e.message}`); } const e = await js('__err.splice(0)').catch(() => []); verifie(!e.length, `${nom}, erreurs : ${e.join(' ; ')}`); };
const lisible = x => { try { JSON.parse(x); return true; } catch { return false; } };
const VILLES = [{ id: '1', name: 'Lyon', sub: 'Rhône, France', lat: 45.75, lon: 4.85 }, { id: '2', name: 'Brest <b>x</b>', sub: 'Finistère, France', lat: 48.39, lon: -4.49 }];

await essai('sans données gardées', async () => {
  await ouvre('#/meteo');
  verifie(await titre() === 'Météo' && await texte('#wxget') === 'Télécharger les prévisions' && !(await texte('#wx')).includes('°'), `première ouverture : ${await texte('#wx')}`);
  verifie(!(await appels()).length, 'la page demande des prévisions sans appui');
  await appuie('#wxget');
  verifie((await appels()).join() === 'refresh' && !await libre() && await texte('#wxget') === 'Téléchargement…', 'un appui : une seule demande, bouton occupé');
  await js(`repond({ error: 'reseau' })`);
  verifie(await texte('.wx-err') === 'Pas de connexion' && await libre() && !(await texte('#wx')).includes('°'), 'hors ligne sans données : message attendu, sans prévision');
  await js(`repond({ error: 'position' })`); verifie(await texte('.wx-err') === 'Position inconnue', 'position refusée non signalée');
  await va('#/'); verifie(!(await texte('#stats')).includes('°'), 'accueil : température sans prévision');
});

await essai('téléchargement', async () => {
  await va('#/meteo'); await appuie('#wxget'); await js(`repond({ at: Date.now(), data: prevision(17, 3, 48.85, 2.35) })`);
  verifie(await texte('.wx-now b') === '17°' && (await texte('.wx-now')).includes('Couvert · ressenti 15°') && (await texte('.wx-now')).includes('Vent 11 km/h'), `heure en cours : ${await texte('.wx-now')}`);
  verifie(await js(`document.querySelectorAll('.wx-hours > div').length === 24 && document.querySelectorAll('.wx-days > .wx-j').length === 7`), '24 heures et 7 jours attendus');
  verifie(/Prévisions du .+ à \d\d:\d\d · 48,85, 2,35 · Open-Meteo · CC BY 4.0/.test(await texte('#wx .attrib')) && await libre() && !await la('#wx .wx-err'), `date et source : ${await texte('#wx .attrib')}`);
  verifie(await js(`lastSync('meteo') > Date.now() - 60000 && !!JSON.parse(localStorage.getItem('syncOk')).meteo`), 'synchronisation réussie non notée');
  await va('#/'); verifie((await texte('#stats')).includes('17°'), 'accueil : température absente');
  await ouvre('#/meteo'); verifie(await texte('.wx-now b') === '17°', 'ouverture directe : prévision gardée non affichée');
});

await essai('échecs avec données gardées', async () => {
  const avant = await cles(), date = await texte('#wx .attrib'); await appels();
  for (const [e, m] of [['reseau', 'Pas de connexion'], ['position', 'Position inconnue']]) {
    await appuie('#wxget'); verifie(await texte('.wx-now b') === '17°' && !await libre(), `${e} : prévision retirée pendant l'attente`);
    await js(`repond({ error: '${e}' })`);
    verifie(await texte('.wx-err') === m && await texte('.wx-now b') === '17°' && await texte('#wx .attrib') === date && await libre(), `${e} : prévision ou date perdue`);
  }
  // Délai dépassé : rien n'arrive, on quitte la page, on y revient, puis l'échec arrive tard, ailleurs.
  await appuie('#wxget'); await va('#/outils'); await va('#/meteo'); verifie(!await libre() && await texte('.wx-now b') === '17°', 'attente oubliée en changeant de page');
  await va('#/'); await js(`repond({ error: 'reseau' })`); await va('#/meteo'); verifie(await libre() && await texte('.wx-now b') === '17°', 'réponse tardive : bouton resté occupé');
  verifie(await cles() === avant, 'un échec a modifié les données gardées');
});

await essai('données anciennes et incomplètes', async () => {
  await js(`sessionStorage.setItem('__prefs', JSON.stringify({ at: Date.now() - 10 * 864e5, data: prevision(17, 95, 48.85, 2.35, {}, -10) }))`); await ouvre('#/meteo');
  verifie((await texte('#wx')).includes('Prévisions expirées') && !await la('.wx-now') && !await la('.wx-chg') && /Prévisions du/.test(await texte('#wx .attrib')), `prévisions de 10 jours : ${await texte('#wx')}`);
  await va('#/'); verifie(!/17°|Orage/.test(await texte('#stats')), 'accueil : prévision expirée affichée');
  await js(`sessionStorage.setItem('__prefs', JSON.stringify({ at: Date.now(), data: (d => { delete d.hourly.apparent_temperature; delete d.hourly.wind_speed_10m; d.hourly.temperature_2m = d.hourly.temperature_2m.map((x, i) => i < 24 ? null : x); return d; })(prevision(17, 3, 48.85, 2.35)) }))`); await ouvre('#/meteo');
  verifie(await texte('.wx-now b') === '—°' && !/ressenti|Vent 0/.test(await texte('.wx-now')), `valeurs absentes : ${await texte('.wx-now')}`);
});

// Réponses incomplètes : la même liste que pour le code Java (test-meteo-java.mjs).
const JOUR = await js(`prevision(0, 0, 0, 0).daily.time[0]`).catch(() => ''), CAS = cas(JOUR);
const ILLISIBLE = 'Prévisions illisibles. Téléchargez-les à nouveau.';
await essai('réponses incomplètes', async () => {
  for (const [nom, corps, bon] of CAS) verifie(await js(`(x => { try { return previsionOk(JSON.parse(x)); } catch { return false; } })(${JSON.stringify(corps)})`) === bon, `réponse ${nom} : jugée ${bon ? 'inutilisable' : 'utilisable'}`);
  // Valeurs facultatives absentes : prévision affichée, sans valeur inventée.
  for (const nom of ['sans ressenti', 'sans pluie ni vent']) {
    await js(`sessionStorage.setItem('__prefs', JSON.stringify({ at: Date.now(), data: ${CAS.find(x => x[0] === nom)[1]} }))`); await ouvre('#/meteo');
    verifie(await texte('.wx-now b') === '17°' && await js(`document.querySelectorAll('.wx-days > .wx-j').length`) === 7 && !/undefined|NaN/.test(await texte('#wx')) && !await la('#wx .wx-err'), `${nom} : ${(await texte('#wx')).slice(0, 160)}`);
  }
  verifie((await texte('.wx-days')).includes('vent —, rafales — km/h'), 'vent absent : pas dit inconnu');
});

await essai('prévision abîmée déjà gardée', async () => {
  await pose('cities', JSON.stringify(VILLES));
  const textes = [...CAS.filter(x => !x[2] && x[1]).map(([nom, corps]) => [nom, `{"at":5,"data":${corps}}`]), ['sans contenu', '{"at":5}'], ['texte coupé', '{"at":5,"da']];
  for (const [nom, x] of textes) {
    await js(`sessionStorage.setItem('__prefs', ${JSON.stringify(x)})`); await ouvre('#/meteo');
    verifie(await texte('#wx .wx-err') === ILLISIBLE && await texte('#wxget') === 'Télécharger les prévisions' && await libre() && !(await texte('#wx')).includes('°') && await la('#baro > *') && await la('[data-city="1"]'), `gardée ${nom} : ${await texte('#wx')}`);
    await va('#/'); verifie(!(await texte('#stats')).includes('°') && await js(`document.querySelectorAll('#toc .tile').length > 0 && !!document.querySelector('#gauges .gauge')`), `gardée ${nom} : accueil en panne`);
    await va('#/trajet'); verifie(await la('#rgo') && !(await texte()).includes('dernière météo'), `gardée ${nom} : trajet en panne`);
    await va('#/calendrier'); verifie(await la('.cday') && !await la('.cwx'), `gardée ${nom} : calendrier en panne`);
  }
  // Échec, puis réussite.
  await va('#/meteo'); await appuie('#wxget'); await js(`repond({ error: 'reseau' })`);
  verifie((await texte('#wx')).includes(ILLISIBLE) && (await texte('#wx')).includes('Pas de connexion') && await libre(), `échec sur une prévision abîmée : ${await texte('#wx')}`);
  await appuie('#wxget'); await js(`repond({ at: Date.now(), data: prevision(17, 3, 48.85, 2.35) })`); verifie(await texte('.wx-now b') === '17°' && !await la('#wx .wx-err'), 'synchronisation réussie : prévision non affichée');
  await va('#/'); verifie((await texte('#stats')).includes('17°'), 'synchronisation réussie : accueil non réparé');
  // En anglais.
  await js(`sessionStorage.setItem('__prefs', '{"at":5,"data":{}}'); localStorage.setItem('langue', '"en"')`); await ouvre('#/meteo');
  verifie(await texte('#wx .wx-err') === 'Unreadable forecast. Download it again.', `en anglais : ${await texte('#wx')}`); await js(`localStorage.setItem('langue', '"fr"')`);
  // Ville : prévision abîmée gardée, puis réussite.
  await js(`localStorage.setItem('wxc_1', '{"at":5}')`); await ouvre('#/meteo'); await appuie('[data-city="1"]'); verifie(await texte('#wx .wx-err') === ILLISIBLE && await libre(), 'ville abîmée gardée : pas de message');
  await js(`plusieurs({ key: 'city:1', at: 6, data: [prevision(23, 0, 45.75, 4.85)] })`); verifie(await texte('.wx-now b') === '23°', 'ville abîmée : non réparée');
});

await essai('villes et trajet, réponses incomplètes', async () => {
  const avant = await js(`localStorage.getItem('wxc_1')`);
  for (const [nom, corps] of CAS.filter(x => !x[2] && lisible(x[1]))) {
    await appuie('#wxget'); await js(`plusieurs({ key: 'city:1', at: 7, data: [${corps}] })`);
    verifie(await js(`localStorage.getItem('wxc_1')`) === avant && await texte('.wx-now b') === '23°' && await texte('#wx .wx-err') === 'Pas de connexion' && await libre(), `ville, réponse ${nom} : bonne prévision remplacée ou échec non dit`);
  }
  await js(`plusieurs({ key: 'city:2', at: 7, data: [] })`); verifie(await js(`localStorage.getItem('wxc_2')`) === null, 'ville, aucune réponse : enregistrée');
  await js(`__net = true; refreshing = { villes: null }; plusieurs({ key: 'cities', at: 8, data: [{}, prevision(9, 61, 48.39, -4.49)] })`);
  verifie(await js(`localStorage.getItem('wxc_1')`) === avant && await js(`JSON.parse(localStorage.getItem('wxc_2')).at === 8 && refreshing.villes.ok === false && refreshing.villes.text === 'Réponse incomplète'`), 'une ville incomplète sur deux : non dit, ou bonne ville perdue');
  await js(`refreshing = { villes: null }; plusieurs({ key: 'cities', at: 9, data: [{}, {}] })`); verifie(await js(`refreshing.villes.ok === false && JSON.parse(localStorage.getItem('wxc_2')).at === 8`), 'toutes les villes incomplètes : échec non dit');
  await ouvre('#/trajet');
  const choisit = async (ou, k) => { await appuie(`[data-tp="${ou}"]`); await appuie(`[data-pk="${k}"]`); await js(`H.patiente(() => !document.querySelector('.modal'))`); await js(`H.pause(100)`); };
  await choisit('from', 'city:1'); await choisit('to', 'city:2'); await appuie('[data-trip-mode="auto"]'); await appels();
  const calcule = async f => { await appuie('#rgo'); const n = (await appels()).find(x => x.startsWith('many route')).split(' ')[2].split(',').length; await js(`plusieurs({ key: 'route', at: 1, data: (${f})(${n}) })`); };
  for (const [nom, f] of [['un point vide', `n => Array.from({ length: n }, (_, i) => i === 3 ? {} : prevision(12, 3, 45, 4))`], ['un point manquant', `n => Array.from({ length: n - 1 }, () => prevision(12, 3, 45, 4))`], ['aucun point', `() => []`]]) {
    await calcule(f); verifie(await texte('#rerr') === 'Pas de connexion' && !await la('#rout .wx-j') && await js(`!document.querySelector('#rgo').disabled`), `trajet, ${nom} : échec non dit`);
  }
  await calcule(`n => Array.from({ length: n }, () => { const d = prevision(12, 3, 45, 4, { 0: { t: null } }); ['precipitation', 'precipitation_probability', 'wind_speed_10m', 'wind_gusts_10m'].forEach(k => delete d.hourly[k]); return d; })`);
  verifie((await texte('#rout')).includes('vent —, rafales — km/h') && !/Gel|undefined|NaN/.test(await texte('#rout')), `trajet, valeurs facultatives absentes : ${(await texte('#rout')).slice(0, 160)}`);
  await js(`['wxc_1', 'wxc_2', 'cities'].forEach(k => localStorage.removeItem(k))`);
});

await essai('heures au temps inconnu', async () => {
  const change = plus => js(`(m => m && m.txt + ' | ' + m.sub)(meteoChange(prevision(17, 3, 48.85, 2.35, ${plus})))`);
  const suite = (de, a, c) => Array.from({ length: a - de }, (_, i) => `${de + i}: { c: ${c} }`).join();
  verifie(await change(`{ ${suite(0, 2, 61)}, ${suite(2, 14, null)} }`) === 'Pluie encore 12 h | Sans interruption sur les 12 prochaines heures', 'pluie, puis inconnu : fin annoncée à tort');
  verifie(await change(`{ ${suite(1, 14, null)} }`) === null, 'temps inconnu annoncé comme du soleil');
  verifie(/^Orage dans/.test(await change(`{ ${suite(0, 3, null)}, 3: { c: 95 } }`)), 'orage après des heures inconnues : non annoncé');
});

await essai('villes', async () => {
  await js(`sessionStorage.setItem('__prefs', JSON.stringify({ at: Date.now(), data: prevision(17, 3, 48.85, 2.35) }))`); await ouvre('#/meteo'); await appels();
  const cherche = q => js(`(() => { document.querySelector('[data-ville]').click(); document.querySelector('#wxq').value = ${JSON.stringify(q)}; document.querySelector('#wxsearch').requestSubmit(); })()`);
  await cherche('Lyon'); verifie((await appels()).join() === 'places Lyon', 'recherche non demandée');
  await js(`onPlaces({ error: 'reseau' })`); verifie(await texte('#wxplaces') === 'Pas de connexion', 'recherche hors ligne non signalée');
  await js(`onPlaces({})`); verifie(await texte('#wxplaces') === 'Aucune ville trouvée', 'réponse vide non signalée');
  await js(`onPlaces({ results: [{ id: 1, name: 'Lyon', admin1: 'Rhône', country: 'France', latitude: 45.75, longitude: 4.85 }] })`); await appuie('#wxplaces [data-p]');
  verifie((await appels()).join() === 'many city:1 45.75 4.85' && await js(`localStorage.getItem('cities')`) === JSON.stringify([VILLES[0]]) && await titre() === 'Lyon', `ville ajoutée : ${await js(`localStorage.getItem('cities')`)}`);
  await js(`plusieurs({ key: 'city:1', at: 5, data: [prevision(23, 0, 45.75, 4.85)] })`);
  verifie(await texte('.wx-now b') === '23°' && await js(`(x => x.at === 5 && x.data.latitude === 45.75)(JSON.parse(localStorage.getItem('wxc_1')))`), 'prévision de la ville non affichée ou non gardée');
  await pose('cities', JSON.stringify(VILLES)); await appuie('[data-city=""]'); await appels();
  verifie(await titre() === 'Météo' && await texte('.wx-now b') === '17°' && !(await js(`document.querySelector('[data-city="2"]').innerHTML`)).includes('<b>x</b>'), 'retour à ma position');
  await appuie('#wxget'); verifie((await appels()).join('|') === 'refresh|many cities 45.75,48.39 4.85,-4.49', 'actualiser : ma position, puis les villes en une demande');
  await js(`plusieurs({ key: 'cities', at: 6, data: [null, prevision(9, 61, 48.39, -4.49)] })`);
  verifie(await js(`JSON.parse(localStorage.getItem('wxc_1')).at === 5 && JSON.parse(localStorage.getItem('wxc_2')).at === 6`) && await texte('.wx-now b') === '17°', 'ville sans réponse : prévision gardée effacée');
  await js(`repond({ error: 'reseau' })`);
  await appuie('[data-city="2"]'); verifie(await texte('.wx-now b') === '9°' && (await texte('.wx-now')).includes('Pluie faible'), 'changement de lieu');
  const avant = await cles(); await appels(); await appuie('#wxget'); verifie((await appels()).join() === 'many city:2 48.39 -4.49', 'actualiser une ville : une seule demande');
  await js(`plusieurs({ key: 'city:2', error: 'reseau' })`); verifie(await texte('.wx-err') === 'Pas de connexion' && await texte('.wx-now b') === '9°' && await cles() === avant, 'échec d\'une ville : données perdues');
  await appuie('#wxdel'); verifie(await js(`JSON.parse(localStorage.getItem('cities')).length`) === 2, 'ville retirée sans confirmation');
  await appuie('#wxdel'); verifie(await js(`JSON.parse(localStorage.getItem('cities')).map(x => x.id).join()`) === '1' && await titre() === 'Météo', 'ville non retirée');
});

const JAUNE = `{ dep: '75', meteo: { t: Date.now(), dep: 3, fra: 3, phen: [['Orages', 3]] } }`;
const orage = `sessionStorage.setItem('__prefs', JSON.stringify({ at: Date.now(), data: prevision(17, 3, 48.85, 2.35, { 3: { c: 95 }, 4: { c: 95 } }) }))`;
await essai('temps qui change, vigilance et baromètre', async () => {
  await js(orage); await pose('obs', JAUNE);
  await js(`sessionStorage.setItem('__baro', JSON.stringify({ has: true, s: [[Date.now() - 3 * 3600e3, 1012], [Date.now() - 1000, 1007.5]] }))`); await ouvre('#/meteo');
  verifie(/^Orage dans [23] h/.test(await texte('.wx-chg')) && await la('.wx-chg.lvl-1'), `orage annoncé : ${await texte('.wx-chg')}`);
  verifie((await texte('#baro')).includes('1007,5 hPa') && (await texte('#baro')).includes('En baisse rapide · −4,5 hPa en 3 h') && await la('#wxbaro svg'), `baromètre : ${await texte('#baro')}`);
  verifie(await la('a[href="#/observatoire?d=meteo"]'), 'lien vers la vigilance absent');
  await va('#/'); verifie(/Orage dans [23] h/.test(await texte('#stats')) && await la('#alerts [data-v="meteo"].lvl-2'), `accueil : ${await texte('#stats')}`);
});

await essai('trajet', async () => {
  await pose('cities', JSON.stringify(VILLES)); await ouvre('#/trajet'); await appels();
  await appuie('#rgo'); verifie(await texte('#rerr') === 'Choisissez un départ et une arrivée' && !(await appels()).length, 'trajet sans arrivée calculé');
  const choisit = async (ou, k) => { await appuie(`[data-tp="${ou}"]`); await appuie(`[data-pk="${k}"]`); await js(`H.patiente(() => !document.querySelector('.modal'))`); await js(`H.pause(100)`); };
  await choisit('from', 'city:1'); await choisit('to', 'city:2'); await appuie('[data-trip-mode="auto"]'); await appuie('#rgo');
  const a = (await appels()).filter(x => x.startsWith('many route')), n = a.length === 1 ? a[0].split(' ')[2].split(',').length : 0;
  verifie(n > 10 && n <= 52 && a[0].startsWith('many route 45.7500,'), `demande du trajet : ${a.join('|').slice(0, 80)}`);
  await js(`plusieurs({ key: 'route', error: 'reseau' })`); verifie(await texte('#rerr') === 'Pas de connexion' && await js(`!document.querySelector('#rgo').disabled`), 'trajet hors ligne non signalé');
  await appuie('#rgo'); await js(`plusieurs({ key: 'route', at: 1, data: Array.from({ length: ${n} }, (_, i) => prevision(12, i === 2 ? 95 : 3, 45, 4, { 0: { g: 70 } })) })`);
  verifie(await js(`document.querySelectorAll('#rout .wx-j').length`) === n && /Orage/.test(await texte('#rout .ustats')) && /Rafales les plus fortes/.test(await texte('#rout .ustats')), `résultat du trajet : ${(await texte('#rout')).slice(0, 120)}`);
  verifie(await js(`!localStorage.getItem('wxc_')`), 'trajet gardé comme une ville');
  await appuie('[data-tp="to"]'); await js(`(() => { document.querySelector('#rq').value = 'Nice'; document.querySelector('#rsearch').requestSubmit(); onPlaces({ results: [{ id: 3, name: 'Nice', country: 'France', latitude: 43.7, longitude: 7.27 }] }); })()`);
  await appuie('[data-pr]'); verifie(await js(`H.patiente(() => document.querySelector('[data-tp="to"]')?.textContent.includes('Nice'))`), 'ville cherchée dans le trajet non choisie');
});

await essai('module absent, puis revenu', async () => {
  await pose('cities', JSON.stringify(VILLES)); await js(orage); const avant = await cles();
  await cdp('Network.setBlockedURLs', { urls: ['*/app-previsions.js'] });
  for (const h of ['#/meteo', '#/trajet']) {
    await ouvre(h); const x = await texte();
    verifie(await titre() === 'Page indisponible' && x.includes('Vos villes et les dernières prévisions restent enregistrées sur ce téléphone.') && !/Aucune|pas d.alerte|expirées/i.test(x), `module absent, ${h} : ${x}`);
  }
  await va('#/'); verifie(/17°/.test(await texte('#stats')) && /Orage dans [23] h/.test(await texte('#stats')) && await la('#alerts [data-v="meteo"].lvl-2'), `module absent : alerte retirée de l'accueil (${await texte('#stats')})`);
  verifie(await cles() === avant, 'module absent : données modifiées');
  // Synchronisation : demandes et enregistrements continuent sans la page.
  await js(`__net = true`); await va('#/actualiser'); await appels(); await js(`refreshing = { meteo: null, villes: null }; refreshStart('meteo'); refreshStart('villes')`);
  verifie((await appels()).join('|') === 'refresh|many cities 45.75,48.39 4.85,-4.49', 'module absent : synchronisation différente');
  await js(`repond({ at: Date.now(), data: prevision(18, 3, 48.85, 2.35) }); plusieurs({ key: 'cities', at: 7, data: [prevision(24, 0, 45.75, 4.85), prevision(10, 61, 48.39, -4.49)] }); plusieurs({ key: 'route', error: 'reseau' }); window.onPlaces && onPlaces({})`);
  verifie(await js(`refreshing.meteo?.ok === true && refreshing.villes?.ok === true && JSON.parse(localStorage.getItem('wxc_2')).at === 7`), 'module absent : réponses d\'Android perdues');
  await js(`refreshing = { meteo: null }; repond({ error: 'reseau' })`); verifie(await js(`refreshing.meteo.ok === false && refreshing.meteo.text === 'Pas de connexion'`), 'module absent : échec non signalé');
  await va('#/'); verifie((await texte('#stats')).includes('18°'), 'module absent : accueil non actualisé');
  await cdp('Network.setBlockedURLs', { urls: [] });
  await ouvre('#/meteo'); verifie(await texte('.wx-now b') === '18°', 'module revenu : prévision non retrouvée');
  await appuie('[data-city="2"]'); verifie(await texte('.wx-now b') === '10°', 'module revenu : ville non retrouvée');
});

await fermer();
if (controles < 190) echecs.push(`${controles} contrôles seulement : test à adapter`);
console.log(echecs.length ? `ÉCHEC\n  ${echecs.join('\n  ')}` : `OK : ${controles} contrôles`);
process.exit(echecs.length ? 1 : 0);
