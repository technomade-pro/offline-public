// Risques, lieux, Veille nationale, carburants, « Tout télécharger » et synchronisation :
// node tools/test-donnees.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome, 9359 par défaut] [un mot : ces essais seuls]
// Fichiers inventés, résultats calculés à la main ; un téléchargement raté garde les données d'avant.
// Module absent : jamais « aucun risque », la synchronisation automatique et la veille d'Android continuent.
import { preparer } from './essais.mjs';
import { modulesPage } from './sources-app.mjs';

const [port = '8377', debugPort = '9359', seul = ''] = process.argv.slice(2), MODULES = modulesPage();
const o = await preparer({ port, debugPort, seul, mini: 100, ponts: `
  try { localStorage.setItem('syncAuto', localStorage.getItem('syncAuto') || 'false'); if (regle('frais')) localStorage.removeItem('autoRefreshAt'); } catch (e) {}
  window.Offline = { start: note('gps'), stop: note('gpsStop'), locationOn: () => regle('loc', true), openLocationSettings: note('reglageGps') };
  window.Device = new Proxy({ openInternal: note('source'), battery: () => regle('bat', 80), keepAwake() {} }, { get: (o, k) => k in o ? o[k] : () => '' });
  window.Veille = { setup: note('veille'), levels: note('niveaux'), manque: note('manque') };
  Object.assign(Maint, { refreshGps: () => false, checkUpdate: note('maj'), limite: () => regle('limite', false) });
  window.Rates = { refresh: note('taux'), data: () => '' }; window.Meteo = { refresh: note('meteo'), many: note('villes'), load: () => '', }; window.Lieux = { data: () => '', info: () => '{}', refresh: note('lieux') };
  // Donnees.java : les fichiers de __f sont reçus, les autres manquent ; la réponse arrive après coup.
  window.__f = regle('f', {});
  window.Donnees = { fetch: (id, l) => { l = JSON.parse(l); __ap.push('recoit ' + id); setTimeout(() => { const r = {}; l.forEach(([n]) => { if (n in __f) r[n] = 1; }); onDonneesProgress(id, l.length, 2048); onDonnees(id, r); }, 20); },
    read: n => __f[n] == null ? '' : typeof __f[n] === 'string' ? __f[n] : JSON.stringify(__f[n]), info: () => '{}', remove: note('efface') };
  window.Cartes = { etat: () => JSON.stringify({ libre: regle('libre', 90e9), fichiers: regle('fichiers', {}), dates: {}, partiels: {}, encours: regle('encours', {}) }), asset: () => '', tuile: () => '', entree: () => '', annuler() {}, supprimer: note('supprime'), pleinEcran() {}, reseau: () => 'wifi', wifi: () => true,
    telecharger: note('telecharge'), verifier: note('verifie'), toutEtat: () => JSON.stringify(regle('tout', null)), toutCommande: note('commande', true),
    toutLance: note('lance', j => { j = JSON.parse(j); sessionStorage.setItem('__tout', JSON.stringify({ ...j, active: true, pause: false, motif: '', echecs: [] })); return true; }) };` });
const { js, verifie, ouvre, va, texte, la, nombre, appuie, appels, lit, pose, regle, ecrit, attend, bloque, essai, choisit } = o;
const ici = () => js(`lastFixSet({ lat: 47, lon: 0 })`);
const fichiers = f => js(`window.__f = ${JSON.stringify(f)}`);
const fini = k => attend(`!DATA_BUSY.${k}`);

const RISQUES = {
  'r_icpe1.json': { total_pages: 1, data: [
    { raisonSociale: '[NC] USINE ALPHA', regime: 'Autorisation', statutSeveso: 'Seveso seuil haut', latitude: 47.01, longitude: 0, commune: 'TOURS', industrie: true },
    { raisonSociale: 'GAEC DU PRE', regime: 'Enregistrement', statutSeveso: '', latitude: 47.02, longitude: 0, commune: 'TOURS', bovins: true },
    { raisonSociale: 'LOIN', regime: 'Déclaration', statutSeveso: '', latitude: 47.12, longitude: 0, commune: 'TOURS', industrie: true },
    { raisonSociale: 'HORS CLASSEMENT', regime: 'Non ICPE', statutSeveso: '', latitude: 47, longitude: 0 }] },
  'r_gaspar.json': { data: [{ code_insee: '37261', libelle_commune: 'TOURS', risques_detail: [{ num_risque: '11', libelle_risque_long: 'Inondation' }, { num_risque: '112', libelle_risque_long: 'Par une crue à débordement lent' }, { num_risque: '13', libelle_risque_long: 'Séisme' }] }] },
  'r_tri.json': { data: [{ libelle_tri: 'TRI de Tours' }] }, 'r_rga.json': { exposition: 'Exposition moyenne' }, 'r_mvt.json': { data: [{ type: 'Glissement', lieu: 'Coteau', latitude: 47.001, longitude: 0, date_debut: '2020-01-02' }] },
  'r_sis.json': { data: [{ nom: 'Ancienne <b>tannerie</b>', nom_commune: 'TOURS', geom: { coordinates: [[0, 47.002], [0, 47.004]] } }] },
  'r_radon.json': { data: [{ classe_potentiel: '3' }] }, 'r_sismique.json': { data: [{ zone_sismicite: '2 - FAIBLE' }] } };

await essai('risques', async () => {
  await ouvre('#/risques'); await js(`lastFixSet(null)`); await appuie('#dget'); verifie((await texte('.toast')).includes('Position inconnue'), 'risques, position inconnue'); verifie(!(await texte()).includes('ucun'), `risques avant le téléchargement : ${await texte()}`);
  await ici(); await fichiers(RISQUES); await appuie('#dget'); verifie(await la('#dget[disabled]'), 'risques, bouton pendant le téléchargement'); await fini('risques');
  const p = await texte(); verifie(/Commune de Tours.*Inondation.*Territoire à risque important : TRI de Tours · Par une crue à débordement lent.*Séisme.*Zone 2 – faible.*Radon.*Potentiel 3 sur 3 \(significatif\).*Retrait-gonflement des argiles.*Exposition moyenne/.test(p), `risques, commune : ${p}`);
  verifie(/Danger majeur 1Usine AlphaTours · surveillance renforcée ?1,11 kmN/.test(p) && /Danger important aucun/.test(p) && /Élevages 1GAEC du PreTours · surveillance courante ?2,22 kmN/.test(p), `risques, installations : ${p}`); verifie(!/Loin|Hors classement/i.test(p), 'risques, trop loin ou hors classement');
  verifie(/Centrale de Chinon.*Centrale de Civaux/.test(p) && /Sols pollués 1Ancienne <b>tannerie<\/b>TOURS ?33\d m/.test(p) && /Mouvements de terrain 1GlissementCoteau · 2020-01-02 ?111 m/.test(p), 'risques, nucléaire, sols et mouvements');
  verifie(await js(`document.querySelector('.plist a[href^="#/c/Crises"]').getAttribute('href')`) === '#/c/Crises?s=Inondation' && await la('a[href="#/c/Crises?s=S%C3%A9isme"]'), 'risques, lien vers la conduite à tenir');
  await appuie('[data-rad="20"]'); verifie((await texte()).includes('Loin') && await lit('riskR') === 20, 'risques, rayon');
  // Panne : tout reste ; panne d'une partie : cette partie reste.
  const avant = JSON.stringify(await lit('risk')); await fichiers({}); await appuie('#dget'); await fini('risques'); verifie(JSON.stringify(await lit('risk')) === avant && (await texte()).includes('Usine Alpha'), 'risques effacés par une panne');
  await fichiers({ 'r_gaspar.json': RISQUES['r_gaspar.json'] }); await appuie('#dget'); await fini('risques'); const r = await lit('risk'); verifie(r.icpe.length === 3 && r.radon === '3' && r.tri.length === 1, 'risques, partie non reçue effacée');
  await appuie('.place'); verifie((await js(`location.hash`)).startsWith('#/aller?'), 'risques, aller vers');
  await ouvre('#/risques'); verifie((await texte()).includes('Usine Alpha') && (await texte()).includes('distances depuis le point téléchargé'), 'risques, relus hors ligne');
});

const LIEUX = { 's_osm.json': { elements: [{ lat: 47.001, lon: 0, tags: { natural: 'spring', name: 'Source Bleue' } }, { lat: 47.003, lon: 0, tags: { natural: 'spring' } }, { geometry: [{ lat: 47.05, lon: 0 }, { lat: 47.01, lon: 0 }], tags: { waterway: 'river', name: 'Loire' } },
  { bounds: { minlat: 46.9, maxlat: 47.1, minlon: -1, maxlon: 1 }, tags: { natural: 'water', water: 'pond' } }, { lat: 47, lon: 0, tags: { shop: 'inconnu' } }] } };
await essai('lieux', async () => {
  await ouvre('#/outils'); await ici(); await fichiers(LIEUX); await va('#/ressources?c=Source'); verifie(await la('#dget'), 'lieux, bouton'); await appuie('#dget'); await fini('ressources');
  verifie((await lit('res')).items.length === 4, 'lieux enregistrés'); await va('#/outils'); await va('#/ressources?c=Source'); const p = await texte(); verifie(/Source Bleue ?111 mN.*Source ?334 mN/.test(p) && await texte('#title') === 'Source', `lieux : ${p}`);
  await va('#/ressources?c=' + encodeURIComponent('Rivière ou canal')); verifie(/Loire ?1,11 km/.test(await texte()), 'lieux, point le plus proche de la rivière'); await va('#/ressources?c=' + encodeURIComponent('Lac, étang ou réservoir')); verifie(/Étang ?Ici/.test(await texte()), `lieux, étang : ${await texte()}`);
  await va('#/ressources?c=Gymnase'); verifie((await texte()).includes('Aucun résultat'), 'lieux, aucun');
  const avant = JSON.stringify(await lit('res')); await fichiers({}); await js(`resDownload()`); await fini('ressources'); verifie(JSON.stringify(await lit('res')) === avant, 'lieux effacés par une panne');
  await va('#/ressources?c=Source'); await appuie('.place'); verifie((await js(`location.hash`)).startsWith('#/aller?'), 'lieux, aller vers');
});

// 1 000 stations : les trois premières près d'ici ; 100 sans gazole. Colonnes : voir carbuRows (donnees.js).
const D = new Date(Date.now() - 864e5).toISOString(), station = (id, lat, dep, sans, gaz, e10) => [id, Math.round(lat * 1e5), 0, `${id} rue Haute`, 'Tours', dep, sans ? 'E10' : 'Gazole;E10', sans ? 'Gazole' : '', '', gaz, '', e10, '', D, '', D, ''].join('|');
const CSV = ['entête', station('1', 47.01, '37', false, 1.799, 1.7), station('2', 47.05, '37', false, 1.599, 1.8), station('3', 47.02, '37', true, 1.5, 1.6), ...Array.from({ length: 997 }, (_, i) => station(String(i + 10), 43, '13', i < 99, 1.7, 1.75))].join('\n');
const jour = n => new Date(Date.now() - n * 864e5 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), M = `${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}`;
const domaine = (id, c, phen = []) => ({ domain_id: id, max_color_id: c, phenomenon_items: phen });
const OBS = { 'o_eco2mix.json': { results: [[0, 60000], [1, 50000]].map(([h, c]) => ({ date_heure: new Date(Date.now() - h * 3600e3).toISOString(), consommation: c, nucleaire: 45000, eolien: 15000, ech_physiques: -5000 })) },
  'o_ecowatt.json': { results: [{ date: jour(0), couleur_du_jour: 2 }, { date: jour(1), couleur_du_jour: 1 }] }, 'o_carbu.csv': CSV,
  'o_rappel.json': { results: [{ date_publication: D, modeles_ou_references: 'lot 12', marque_produit: 'ferme <i>bio</i>', motif_rappel: 'Listeria', sous_categorie_produit: 'Fromages', libelle: 'camembert au lait cru' }] },
  'o_vigicrues.json': { features: [{ properties: { NivInfViCr: 2, lbentcru: 'Loire tourangelle', cdensup_1: 'X1' }, geometry: { coordinates: [[0, 47.1], [0, 47.05]] } }, { properties: { NivInfViCr: 4, lbentcru: 'Garonne' }, geometry: { coordinates: [[0, 43]] } }] },
  'o_commune.json': { data: [{ code_insee: '37261' }] }, 'o_mf_mois.html': `<a href="/x/${M}/01/">`, 'o_mf_jour.html': '<a href="/x/010000/">',
  'o_vigieau.json': [{ nom: 'Zone A', niveauGravite: 'vigilance', usages: [] }, { nom: 'Zone B', niveauGravite: 'alerte_renforcee', arrete: { dateDebutValidite: '2026-07-01', cheminFichier: 'https://exemple.test/arrete.pdf' }, usages: [{ nom: 'Arrosage', description: 'Interdit.\nSauf les potagers.' }] }],
  'o_mf.json': { product: { update_time: new Date().toISOString(), periods: [{ echeance: 'J', text_items: { text: ['Orages attendus.'] }, timelaps: { domain_ids: [domaine('37', 3, [{ phenomenon_id: 3, phenomenon_max_color_id: 3 }]), domaine('13', 1), domaine('FRA', 4)] } }, { echeance: 'J1', timelaps: { domain_ids: [domaine('37', 2)] } }] } } };
await essai('veille', async () => {
  await ouvre('#/observatoire'); await ici(); await fichiers(OBS); await appels(); await appuie('#dget'); await fini('observatoire'); const p = await texte();
  verifie(/^Alerte/.test(p) && /Électricité60,0 GW.*Alerte/.test(p) && /Gazole en rupture : 33 %/.test(p) && /EauRestrictions : alerte renforcée/.test(p) && /MétéoDépartement 37.*Alerte/.test(p) && /1 rappel en 7 jours/.test(p), `veille : ${p}`);
  const a = await appels(); verifie(a.includes('veille 37 37261 47 0') && a.includes('niveaux {"elec":2,"carbu":2,"meteo":2,"eau":2,"crues":1}') && a.includes('efface o_vigicrues'), `veille d'Android : ${a.filter(x => /veille|niveaux|efface/.test(x))}`);
  await va('#/observatoire?d=elec'); let d = await texte(); verifie(/Production 60,0 GW.*Nucléaire45,0 GW.*Éolien15,0 GW/.test(d) && /Exportations5,0 GW/.test(d) && await nombre('.obs-spark') === 1, `veille, électricité : ${d}`);
  await va('#/observatoire?d=carbu'); d = await texte(); verifie(/France 1.?000 stations/.test(d) && /Gazole en rupture10.%/.test(d) && /La plus proche · Gazole 1,799 €/.test(d) && /La moins chère · Gazole 1,599 €/.test(d), `veille, carburants : ${d}`);
  await va('#/observatoire?d=eau'); d = await texte(); verifie(/Zone B/.test(d) && /ArrosageInterdit\. ?Sauf les potagers\./.test(d) && /Loire tourangelle5,56 km/.test(d) && !d.includes('Garonne'), `veille, eau : ${d}`); await appels(); await appuie('[data-src]'); verifie((await appels()).includes('source https://exemple.test/arrete.pdf'), 'veille, arrêté');
  await va('#/observatoire?d=meteo'); d = await texte(); verifie(/Orages/.test(d) && d.includes('Orages attendus.') && await nombre('#vigimap [data-d]') > 95, `veille, météo : ${d}`); const coul = () => js(`document.querySelector('#vigimap [data-d="37"]').getAttribute('fill')`); verifie(await coul() === '#ffb82b', 'veille, couleur du jour');
  await js(`document.querySelector('#vigimap [data-d="37"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))`); verifie(await texte('#vigiinfo') === 'Indre-et-Loire (37) : vigilance orange', 'veille, département touché'); await appuie('[data-vday="J1"]'); verifie(await coul() === '#fff600' && await texte('#vigiinfo') === '', 'veille, demain');
  await js(`document.querySelector('#vigimap [data-d="75"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))`); verifie(await texte('#vigiinfo') === 'Paris (75) : inconnue', 'veille, couleur inconnue');
  await va('#/observatoire?d=alim'); d = await texte(); verifie(d.includes('Camembert au lait cru') && d.includes('<i>') && d.includes('Listeria') && !await la('.rappel i:not([aria-hidden])'), `veille, rappels : ${d}`);
  // Panne : les données restent ; données trop vieilles : « Non disponible », jamais « Normal ».
  await va('#/observatoire'); const avant = await lit('obs'); await fichiers({}); await js(`obsDownload()`); await fini('observatoire'); const s = await lit('obs'); verifie(JSON.stringify({ ...s, at: 0 }) === JSON.stringify({ ...avant, at: 0 }), 'veille effacée par une panne');
  s.elec.t = s.meteo.t = s.vigieau.t = s.crues.t = s.carbu.t = 1e12; await pose('obs', s); await va('#/outils'); await va('#/observatoire'); d = await texte(); verifie(/^Non disponible/.test(d) && !d.includes('Normal'), `veille, données trop vieilles : ${d}`);
});

await essai('carburants', async () => {
  await ouvre('#/carburants'); verifie((await texte()).includes('Aucun prix téléchargé'), 'carburants, rien'); await ici(); await fichiers({ 'o_carbu.csv': CSV }); await appuie('#dget'); await fini('carburants');
  const noms = () => js(`[...document.querySelectorAll('.pfuel .place')].map(x => x.textContent.match(/(\\d+) rue/)[1]).join()`); verifie(await noms() === '1,2,3' && (await texte('.pfuel')).includes('1,799 €') && (await texte('.prow2:nth-child(3)')).includes('Rupture'), `carburants, plus proches : ${await noms()} ${await texte('.pfuel')}`);
  await va('#/carburants-prix'); verifie(await noms() === '2,1', `carburants, moins chers : ${await noms()}`); await appuie('[data-fuel="1"]'); verifie(await noms() === '3,1,2' && await lit('carbuFuel') === 1, 'carburants, E10');
  await appuie('[data-fav="3"]'); verifie((await lit('carbuFav')).join() === '3', 'carburants, favorite'); await va('#/carburants-fav'); verifie(await noms() === '3', 'carburants, favorites'); await appuie('[data-fav="3"]'); verifie((await texte()).includes('Aucune station favorite'), 'carburants, favorite retirée');
  const avant = JSON.stringify(await lit('carbuPrix')); await fichiers({}); await js(`fuelDownload()`); await fini('carburants'); verifie(JSON.stringify(await lit('carbuPrix')) === avant, 'prix effacés par une panne');
  await va('#/carburants'); await appuie('.pfuel .place'); verifie((await js(`location.hash`)).startsWith('#/aller?'), 'carburants, aller vers');
});

await essai('tout télécharger', async () => {
  await ouvre('#/tout'); verifie((await texte()).includes('Choisissez votre département') && !await la('#tdgo'), 'tout, sans département'); await ecrit('#tddep', '37', 'change'); verifie(await lit('toutDep') === '37' && await la('#tdgo') && /Carte de l’Indre-et-Loire.*Langues.*Reste de la région/.test(await texte()), `tout, étapes : ${await texte()}`);
  await appuie('[data-tdp="france"]'); verifie(await lit('toutPortee') === 'france' && (await texte()).includes('Reste de la France'), 'tout, étendue'); await appuie('[data-tdp="region"]');
  await regle('net', false); await appuie('#tdgo'); verifie((await texte('.toast')).includes('Pas de connexion') && await lit('tout') === null, 'tout, hors ligne'); await regle('net', true);
  await regle('bat', 20); await pose('wifiInfo', 1); await appels(); await appuie('#tdgo'); verifie((await texte('.modal')).includes('Il reste 20 %') && !(await appels()).some(x => x.startsWith('lance')), 'tout, batterie faible'); await choisit('.modal button', 'Télécharger'); await attend(`document.querySelector('#tdpc')`);
  const l = (await appels()).find(x => x.startsWith('lance')), j = JSON.parse(l.slice(6)); verifie(j.noms[0] === '37-plan' && j.noms.includes('dico-fr') && j.noms.includes('moteur-ocr') && j.noms.includes('41-plan') && !j.noms.includes('13-plan') && j.seul === false && j.total > 5e8, `tout, fichiers demandés : ${j.noms.length} ${j.noms.filter(n => /plan/.test(n))} ${j.seul} ${j.total} ${j.noms.slice(4, 14)}`);
  verifie(await texte('#tdpc') === '0 %' && await texte('#tdpause') === 'Pause', 'tout, départ'); await regle('fichiers', Object.fromEntries(j.noms.slice(0, 4).map(n => [n, 1e6]))); await js(`onTout()`); verifie(await texte('[data-td="dep"] .td-ok') === 'Prêt' && await texte('#tdpc') !== '', 'tout, avancement');
  await appuie('#tdpause'); verifie((await appels()).includes('commande pause'), 'tout, pause'); const f = { ...j, active: false, pause: true, motif: '', echecs: [] }; await regle('tout', f); await js(`onTout()`); verifie(await texte('#tdpause') === 'Reprendre' && (await texte('#tdtxt')).startsWith('En pause.'), 'tout, en pause'); await appuie('#tdpause'); verifie((await appels()).includes('commande reprend'), 'tout, reprise');
  // Un fichier reçu pendant la file ne fait pas de message ; la reprise est automatique après une coupure, pas après une pause.
  await js(`document.querySelectorAll('.toast').forEach(x => x.remove())`); await regle('tout', { ...f, pause: false, active: true }); await js(`onCartes('37-plan', 1, 1, 'done')`); verifie(!await la('.toast') && !await js(`toutMuet`), 'tout, message à chaque fichier');
  await appels(); await regle('tout', { ...f, pause: false }); await js(`onNet(false); onNet(true)`); verifie((await appels()).includes('commande reprend'), 'tout, reprise au retour du réseau'); await regle('tout', f); await js(`onNet(false); onNet(true)`); verifie(!(await appels()).includes('commande reprend'), 'tout, pause non respectée');
  await appuie('#tdstop'); verifie(!(await appels()).includes('commande arrete'), 'tout, arrêt sans confirmation'); await choisit('.modal button', 'Arrêter'); verifie((await appels()).includes('commande arrete'), 'tout, arrêt');
  await regle('tout', { noms: [], echecs: ['x-plan'] }); await js(`onTout()`); await attend(`document.querySelector('.td-ko')`); verifie((await texte('.td-ko')).startsWith('1 fichier non reçu'), 'tout, fichier non reçu'); await regle('libre', 1e9); await regle('fichiers', {}); await js(`onTout()`); verifie((await texte()).includes('Espace insuffisant'), 'tout, place insuffisante');
});

await essai('synchronisation', async () => {
  await ouvre('#/actualiser'); verifie(await nombre('[data-r]') === 10 && await texte('[data-r="risques"] .rst') === 'Jamais actualisé', `synchronisation : ${await nombre('[data-r]')} ${await texte()}`); await appels();
  await fichiers({ 'o_carbu.csv': CSV, ...RISQUES }); await appuie('#netgo'); verifie(await la('#netgo[disabled]') && await texte('[data-r="risques"] .rst') === 'En attente de la position GPS', 'synchronisation, attente du GPS'); let a = await appels(); verifie(a.some(x => x.startsWith('taux')) && a.some(x => x.startsWith('maj')) && a.includes('gps'), `synchronisation, demandes : ${a}`);
  await js(`onSensors({ lat: 47, lon: 0, acc: 8, t: Date.now() })`); await fini('risques'); await fini('observatoire'); verifie(await texte('[data-r="gps"] .rst') === 'position à ± 8 m' && (await texte('[data-r="risques"] .rst')).startsWith('À jour (3 installations)'), `synchronisation, risques : ${await texte('[data-r="risques"]')}`);
  verifie((await texte('[data-r="lieux"] .rst')) !== '' && (await lit('syncOk')).risques > 0, 'synchronisation, date gardée'); await js(`onUpdateCheck('none')`); verifie((await texte('[data-r="maj"] .rst')).startsWith('Offline est à jour'), 'synchronisation, version');
  // Hors ligne : la ligne attend, puis part seule au retour du réseau. Position refusée : bouton du réglage.
  await regle('net', false); await js(`onNet(false)`); await appels(); await appuie('[data-r="carburants"]'); verifie(await la('[data-r="carburants"].wait') && !(await appels()).includes('recoit carburants'), 'synchronisation, attente du réseau'); await regle('net', true); await js(`onNet(true)`); verifie((await appels()).includes('recoit carburants'), 'synchronisation, reprise au retour du réseau'); await fini('carburants');
  await regle('loc', false); await appuie('[data-r="gps"]'); verifie(await la('.rloc'), 'synchronisation, localisation coupée'); await appels(); await appuie('.rloc'); verifie((await appels()).some(x => x.startsWith('reglageGps')), 'synchronisation, réglage'); await regle('loc', true);
  await va('#/outils'); await va('#/actualiser?go=1'); verifie(await js(`location.hash`) === '#/actualiser', 'synchronisation, adresse go=1');
});

// frais : la dernière synchronisation est oubliée à l'ouverture (la page qu'on quitte en lance une aussi).
await essai('automatique', async () => {
  await ouvre('#/outils'); await pose('syncAuto', true); await regle('frais', true); await ouvre('#/outils'); const a = await appels(); verifie(a.some(x => x.startsWith('taux')) && a.includes('recoit obs'), `synchronisation à l'ouverture : ${a}`); await regle('frais', false); await ouvre('#/outils'); verifie(!(await appels()).includes('recoit obs'), 'synchronisation deux fois en dix minutes');
  await pose('syncAuto', false); await regle('frais', true); await ouvre('#/outils'); verifie(!(await appels()).includes('recoit obs'), 'synchronisation coupée');
  // Écran d'ouverture : le journal, puis l'accueil.
  await pose('syncAuto', true); await ouvre('#/'); verifie(await nombre('#boot .boot-l') === 10, `écran d'ouverture : ${await nombre('#boot .boot-l')}`); await appuie('.boot-skip'); verifie(await attend(`!document.querySelector('#boot')`), 'écran d\'ouverture, passer');
});

await essai('modules absents', async () => {
  await ouvre('#/outils'); await ici(); await fichiers({ ...OBS, ...RISQUES, ...LIEUX }); await js(`risqDownload(); obsDownload(); resDownload()`); await fini('risques'); await fini('observatoire'); await fini('ressources'); const garde = await js(`JSON.stringify(['risk', 'obs', 'res', 'carbuPrix'].map(k => localStorage.getItem(k)))`); await bloque(MODULES);
  for (const [f, h, alerte] of [['app-risques.js', '#/risques', 1], ['app-lieux.js', '#/ressources?c=Source'], ['app-veille.js', '#/observatoire', 1], ['app-carburants.js', '#/carburants-prix'], ['app-tout.js', '#/tout'], ['app-synchro.js', '#/actualiser']]) if (MODULES.includes(f)) {
    await ouvre(h); const p = await texte(); verifie(await texte('#title') === 'Page indisponible', `${f} absent : pas de message`); if (alerte) verifie(p.includes('Cela ne veut pas dire') && !/Normal|aucun$/.test(p), `${f} absent, message : ${p}`); }
  await ouvre('#/outils'); verifie(await js(`JSON.stringify(['risk', 'obs', 'res', 'carbuPrix'].map(k => localStorage.getItem(k)))`) === garde, 'données changées sans les modules');
  // La synchronisation, la veille d'Android, la file et le plan familial marchent encore.
  await ici(); await fichiers({ ...OBS, ...RISQUES }); await js(`document.body.click(); refreshAll(true)`); await js(`onSensors({ lat: 47, lon: 0, acc: 8, t: Date.now() })`); await fini('observatoire'); await fini('risques'); const a = await appels(); verifie(a.some(x => x.startsWith('niveaux {"elec":2')), `veille d'Android arrêtée sans les modules : ${a}`); verifie((await lit('syncOk')).observatoire > 0, 'synchronisation arrêtée sans les modules');
  await va('#/pims'); await js(`document.querySelector('[data-s="risques"]').open = true`); verifie(await la('[data-pr="Inondation"].on') && await la('[data-pr="Séisme"].on'), 'plan familial, risques sans les modules');
  await regle('tout', { noms: ['37-plan'], total: 1e9, active: false, pause: false, motif: '', echecs: [] }); await js(`onTout(); onNet(false); onNet(true)`); verifie((await appels()).includes('commande reprend'), 'file arrêtée sans les modules'); await js(`onCartes('37-plan', 1, 1, 'done')`);
  await va('#/tout'); await js(`onTout()`); await va('#/'); verifie((await texte('#toc')).length > 20, 'accueil en panne sans les modules'); await bloque([]);
});
await o.fin();
