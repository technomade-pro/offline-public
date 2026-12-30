// ---------- Accueil ----------
function chapterLink(id, title) {
  return `<a class="chap" href="#/c/${id}"><span>${title}</span>${favs().includes(id) ? `<i class="star on" aria-label="${t('Favori')}">${icon('star-on')}</i>` : ''}</a>`;
}

// ---------- Accueil ----------
// ICON et icon() : jeu d'icônes dans ui.js (refonte, lot 3).

// Applications externes : [paquet F-Droid, nom, rôle, autres paquets qui font l'affaire].
const APPS = [
  ['app.comaps.fdroid', 'CoMaps', t('Carte hors ligne avec relief, recherche et itinéraires'),
    ['app.comaps', 'app.comaps.google', 'app.organicmaps', 'app.organicmaps.web']],
  ['com.cube.gdpc.fa', 'Premiers Secours (Croix-Rouge)', t('Gestes de premiers secours de la Croix-Rouge, lisibles hors ligne'), [], 'play'],
  ['com.mobilehealth.cardiac', 'Staying Alive', t('Carte participative des défibrillateurs, guide des gestes qui sauvent, volontaires alertés d\x27un arrêt cardiaque proche. Ne remplace pas l\x27appel au 15, au 18 ou au 112. Hors ligne : non documenté'), [], 'play'],
  ['org.fdroid.fdroid', 'F-Droid', t('Magasin d\'applications libres, pour les mettre à jour plus tard'), []],
  ['com.foobnix.pro.pdf.reader', 'Librera', t('Lire les livres EPUB d\x27Offline (encyclopédies, mode d\x27emploi) et les PDF, taille du texte réglable, hors ligne'), []],
  ['org.localsend.localsend_app', 'LocalSend', t('Envoyer fichiers et photos aux appareils proches par le Wi-Fi local, sans internet'), []],
  ['com.geeksville.mesh', 'Meshtastic', t('Messages texte sans réseau mobile, par radio LoRa (avec un boîtier Meshtastic)'), []],
  ['org.briarproject.briar.android', 'Briar', t('Messagerie sécurisée avec vos proches, par Tor, Wi-Fi ou Bluetooth, sans serveur'), []],
  ['com.bitchat.droid', 'Bitchat', t('Messagerie entre téléphones proches par Bluetooth, sans internet ni réseau mobile'), [], 'play'],
  ['com.labs.merlinbirdid.app', 'Merlin Bird ID', t('Reconnaître les oiseaux à leur chant ou en photo, hors ligne avec le pack Europe'), [], 'play'],
  ['org.inaturalist.seek', 'Seek', t('Reconnaître plantes et animaux à l\x27appareil photo, sur le téléphone. Jamais pour décider de manger une plante ou un champignon'), [], 'play'],
  ['com.t11.skyviewfree', 'SkyView Lite', t('Reconnaître étoiles, planètes et constellations en pointant le téléphone vers le ciel, hors ligne'), ['com.t11.skyview'], 'play'],
];
// Le cinquième champ « play » marque une application absente de F-Droid : on ouvre sa fiche Google Play.
function missingApps() {
  const all = APPS.flatMap(([p, , , alt]) => [p, ...alt]);
  const have = new Set(window.Apps ? Apps.installed(all.join(',')).split(',') : []);
  return APPS.filter(([p, , , alt]) => ![p, ...alt].some(x => have.has(x)));
}
function installApps(list) {
  if (!window.Apps) return;
  const fdroid = list.filter(a => a[4] !== 'play'), play = list.filter(a => a[4] === 'play');
  if (fdroid.length) Apps.install(JSON.stringify(fdroid.map(([p, n]) => [p, n])));
  else if (play.length) Apps.openStore(play[0][0]);
}
const APPS_NOTE = 'Certaines fonctions d\'Offline s\'appuient sur des applications externes : CoMaps pour les itinéraires, Premiers Secours de la Croix-Rouge pour les gestes d\'urgence. Installez-les tant que vous avez internet.';
// Les applications tierces sont un plus : les boutons qui ouvrent CoMaps ne s'affichent que si une carte est
// installée (CoMaps ou Organic Maps). Tout le reste d'Offline fonctionne sans elles (1.75).
function mapsCheck() {
  const a = APPS.find(x => x[1] === 'CoMaps'), all = a ? [a[0], ...a[3]] : [];
  const ok = !window.Apps || !all.length || Apps.installed(all.join(',')).split(',').some(Boolean);
  document.documentElement.dataset.maps = ok ? '1' : '0';
}
window.onApps = () => {
  mapsCheck();
  if (document.body.classList.contains('home')) renderHome();
  else if (location.hash.startsWith('#/applis')) renderApps();
};
// Lieux autour de soi : [libellé, recherche dans CoMaps (si différente du libellé), étiquette OpenStreetMap].
const MAP_SEARCH = [
  ['Eau et hygiène', [['Eau potable', '', 'amenity=drinking_water'], ['Source', '', 'natural=spring'], ['Point d\x27eau', '', 'amenity=water_point'],
    ['Toilettes', '', 'amenity=toilets'], ['Douche', '', 'amenity=shower']]],
  ['Secours et santé', [['Hôpital', '', 'amenity=hospital'], ['Pharmacie', '', 'amenity=pharmacy'], ['Défibrillateur', '', 'emergency=defibrillator'],
    ['Médecin', 'Cabinet médical', 'amenity=doctors'], ['Police', '', 'amenity=police'], ['Pompiers', 'Caserne de pompiers', 'amenity=fire_station'],
    ['Téléphone d\x27urgence', '', 'emergency=phone']]],
  ['Abri', [['Refuge', '', 'amenity=shelter'], ['Refuge de montagne', '', 'tourism=alpine_hut'], ['Refuge non gardé', '', 'tourism=wilderness_hut'],
    ['Camping', '', 'tourism=camp_site'], ['Point de rassemblement', 'Point de rassemblement d\x27urgence', 'emergency=assembly_point']]],
  ['Établissements scolaires', [['École', '', 'scol=ecole'], ['Collège', '', 'scol=college'], ['Lycée', '', 'scol=lycee'],
    ['Autre établissement scolaire', 'École', 'scol=autre'], ['Enseignement supérieur', 'Université', 'scol=sup']]],
];
// Établissements scolaires : niveau donné par l'étiquette school:FR d'OpenStreetMap, sinon deviné d'après le nom.
function scolTags(amenity, fr, name) {
  if (amenity === 'college' || amenity === 'university') return ['scol=sup'];
  if (amenity !== 'school') return [];
  const t = [], v = (fr || '').toLowerCase(), n = (name || '').toLowerCase();
  if (/maternelle|élémentaire|elementaire|primaire/.test(v)) t.push('scol=ecole');
  if (/collège|college|secondaire/.test(v)) t.push('scol=college');
  if (/lycée|lycee|secondaire/.test(v)) t.push('scol=lycee');
  if (!t.length) {
    if (/coll[èe]ge/.test(n)) t.push('scol=college');
    if (/lyc[ée]e/.test(n)) t.push('scol=lycee');
    if (!t.length && /[ée]cole|groupe scolaire|maternelle/.test(n)) t.push('scol=ecole');
  }
  return t.length ? t : ['scol=autre'];
}
// Stations-service : lieux de la Carte, affichés dans la rubrique Carburant des ressources.
const MAP_FUEL = ['Station-service', '', 'amenity=fuel'];
// Commerces d'alimentation : lieux de la Carte, affichés en tête de la rubrique Alimentation des ressources.
const MAP_FOOD = [['Supermarché', '', 'shop=supermarket'], ['Boulangerie', '', 'shop=bakery']];
const MAP_CATS = [...MAP_SEARCH.flatMap(([, items]) => items), ...MAP_FOOD, MAP_FUEL];

// Lieux téléchargés par Places.java (OpenStreetMap, 15 km autour d'une position), lus une fois puis gardés en mémoire.
// Ligne : type|lat|lon|amenity|natural|emergency|tourism|shop|shelter_type|name|brand|opening_hours|school:FR
// placesBusy : téléchargement des lieux en cours ; les autres fichiers le changent par placesBusySet.
let placesCache = null, placesBusy = false;
function placesBusySet(on) { placesBusy = on; }
function placesMeta() { try { const m = window.Lieux ? Lieux.meta() : ''; return m ? JSON.parse(m) : null; } catch { return null; } }
function allPlaces() {
  const meta = placesMeta();
  if (!meta) return null;
  if (placesCache && placesCache.at === meta.at) return placesCache;
  const keys = ['amenity', 'natural', 'emergency', 'tourism', 'shop'];
  const list = [], towns = [];
  for (const line of Lieux.data().split('\n')) {
    // Overpass met entre guillemets les valeurs qui contiennent des espaces ou des points-virgules.
    const f = line.split('|').map(v => v.length > 1 && v[0] === '"' && v.endsWith('"') ? v.slice(1, -1).replace(/""/g, '"') : v);
    if (f.length < 12 || !f[1]) continue;
    // Villes et villages (colonne « place », depuis la 1.75) : repères pour situer un lieu sans adresse.
    if (f[13]) { if (f[9]) towns.push({ lat: +f[1], lon: +f[2], name: f[9] }); continue; }
    // Abris de bus (nombreux en ville) et abris pour le bétail : sans intérêt comme refuge.
    if (f[3] === 'shelter' && ['public_transport', 'field_shelter'].includes(f[8])) continue;
    const tags = [...keys.map((k, i) => f[3 + i] ? `${k}=${f[3 + i]}` : '').filter(Boolean), ...scolTags(f[3], f[12], f[9])];
    list.push({ lat: +f[1], lon: +f[2], tags, name: f[9], brand: f[10], hours: f[11], street: [f[14], f[15]].filter(Boolean).join(' '), city: f[16] || '' });
  }
  placesCache = { at: meta.at, meta, list, towns };
  return placesCache;
}
// Position de référence : la dernière position GPS, sinon le lieu du téléchargement.
const placesFrom = meta => lastFix || (meta ? { lat: meta.lat, lon: meta.lon, center: true } : null);
// Où se trouve un lieu : son adresse OpenStreetMap si elle existe, sinon la ville ou le village le plus proche.
function placeWhere(x) {
  const p = allPlaces();
  let town = x.city, near = '';
  if (!town && p && p.towns.length) {
    let best = null;
    for (const v of p.towns) { const d = distM(x, v); if (!best || d < best.d) best = { d, name: v.name }; }
    if (best && best.d < 8000) { town = best.name; if (!x.street) near = /^[aeiouyhéèêâîôû]/i.test(town) ? t('près d’{nom}', { nom: town }) : t('près de {nom}', { nom: town }); }
  }
  return [x.street, near || town].filter(Boolean).join(', ');
}
function nearby(tag, from) {
  const p = allPlaces();
  if (!p || !from) return [];
  return p.list.filter(x => x.tags.includes(tag)).map(x => ({ ...x, d: distM(from, x) })).sort((a, b) => a.d - b.d);
}
function placesDownload() {
  if (!window.Lieux || placesBusy) return false;
  let from = lastFix;
  if (!from) { const d = ownForecast(); if (d) from = { lat: d.latitude, lon: d.longitude }; }
  if (!from) { toast(t('Position inconnue')); return false; }
  placesBusy = true;
  Lieux.refresh(from.lat, from.lon);
  // Les ressources de la Carte (eau, nature, équipements…) se téléchargent en même temps.
  if (window.Donnees) resDownload();
  return true;
}
window.onPlacesData = r => {
  placesBusy = false;
  if (window.carteLieuxMaj && location.hash.startsWith('#/map')) carteLieuxMaj();
  if (location.hash.startsWith('#/urgence') && !document.querySelector('.modal')) renderUrgence();
  refreshMark('lieux', !r.error, r.error ? t('Pas de connexion') : t('À jour ({n} lieux)', { n: (allPlaces() || { list: [] }).list.length }));
  if (location.hash.startsWith('#/carte')) renderMap(new URLSearchParams(location.hash.split('?')[1] || '').get('s'));
};
function placesStatus(meta, from) {
  const far = meta && lastFix && distM(lastFix, meta) > 5000;
  const btn = `<button class="btn${!meta || far ? ' solid' : ''}" id="plget"${placesBusy ? ' disabled' : ''}>${placesBusy ? t('Téléchargement…') : meta ? t('Actualiser autour de moi') : t('Télécharger les lieux autour de moi')}</button>`;
  const when = meta ? new Date(meta.at).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  return `<div class="actions">${btn}</div>${meta ? `<p class="attrib">${t('{n} km autour du point téléchargé le {date}', { n: meta.r / 1000, date: when })}${from && from.center ? ` · ${t('distances depuis ce point')}` : ''} · ${t('© contributeurs OpenStreetMap, ODbL')}</p>` : ''}`;
}
// Icône des lignes de Lieux (2.59) : une par type de lieu, sinon celle de la rubrique.
const LIEU_T = {
  'Eau potable': 'l-robinet', 'Source': 'l-contrast-drop-2', 'Point d\x27eau': 'l-drop', 'Toilettes': 'l-wc', 'Douche': 'l-douche', 'Hôpital': 'l-hospital',
  'Pharmacie': 'l-capsule', 'Défibrillateur': 'l-aed', 'Médecin': 'l-stethoscope', 'Police': 'l-police-badge', 'Pompiers': 'l-fire', 'Téléphone d\x27urgence': 'l-phone',
  'Refuge': 'l-umbrella', 'Refuge de montagne': 'l-landscape', 'Refuge non gardé': 'l-door-open', 'Camping': 'l-tent', 'Point de rassemblement': 'l-team', 'École': 'l-pencil',
  'Collège': 'l-book-open', 'Lycée': 'l-flask', 'Autre établissement scolaire': 'l-school', 'Enseignement supérieur': 'l-graduation-cap', 'Supermarché': 'l-shopping-cart', 'Boulangerie': 'l-bread',
  'Rivière ou canal': 'l-ship-2', 'Ruisseau': 'l-ruisseau', 'Lac, étang ou réservoir': 'l-sailboat', 'Château d\x27eau': 'l-chateau', 'Réservoir couvert': 'l-database-2', 'Barrage': 'l-barrage',
  'Forêt ou bois': 'l-tree', 'Réserve naturelle': 'l-leaf', 'Verger': 'l-plant', 'Marché': 'l-store-2', 'Vente à la ferme': 'l-seedling', 'Moulin': 'l-moulin',
  'Déchetterie': 'l-recycle', 'Bricolage ou quincaillerie': 'l-hammer', 'Magasin agricole': 'l-truck', 'Scierie ou dépôt de bois': 'l-stack', 'Garage auto': 'l-car', 'Sport, chasse ou pêche': 'l-crosshair',
  'Salle des fêtes': 'l-community', 'Gymnase': 'l-basketball', 'Lieu de culte': 'l-ancient-pavilion', 'Bureau de poste': 'l-mail', 'Distributeur de billets': 'l-bank-card', 'Vétérinaire': 'l-patte',
  'Gare': 'l-train', 'Gendarmerie ou police': 'l-police-badge', 'Mairie': 'l-government', 'Pont': 'l-pont', 'Centrale électrique': 'l-flashlight', 'Station-service en rupture': 'l-oil',
};
const LIEU_IC = { 'Eau et hygiène': 'drop', 'Secours et santé': 'med', 'Abri': 'tent', 'Établissements scolaires': 'book', 'Eau': 'drop', 'Nature': 'leaf', 'Alimentation': 'fork',
  'Matériaux et outils': 'tools', 'Abri et services': 'home', 'Équipements': 'pin', 'Énergie': 'bolt', 'Carburant': 'fuel' };
function renderMap(s) {
  const cat = new URLSearchParams(location.hash.split('?')[1] || '').get('c');
  const item = cat && MAP_CATS.find(c => c[0] === cat);
  if (item) return renderPlaces(item);
  const meta = placesMeta(), from = placesFrom(meta);
  // Dans chaque rubrique, les catégories vont de la plus proche à la plus lointaine ; « Aucun » à la fin (1.75).
  const line = (l, href, n, ic) => ({ d: n.length ? n[0].d : Infinity, h: `<a class="prow" href="${href}">${pic(ic)}<span>${t(l)}</span>
      ${meta || n.length ? `<small>${n.length ? `${n.length} · ${fmtDist(n[0].d)}` : t('Aucun')}</small>` : ''}<i class="chev" aria-hidden="true">${CHEV}</i></a>` });
  const sorted = lines => lines.sort((a, b) => a.d - b.d).map(x => x.h).join('');
  const row = g => ([l, , tag]) => line(l, `#/carte?c=${encodeURIComponent(l)}`, meta ? nearby(tag, from) : [], LIEU_T[l] || LIEU_IC[g]);
  const res = g => ([l]) => line(l, `#/ressources?c=${encodeURIComponent(l)}`, from ? resNearby(l, from) : [], LIEU_T[l] || LIEU_IC[g]);
  renderPage(t('Lieux'), `<div class="actions map-top"><a class="btn solid" href="#/map?f=tout">${t('Voir sur la carte')}</a></div>` + placesStatus(meta, from) +
    MAP_SEARCH.map(([g, items]) => groupFold('map:' + g, t(g), `<div class="plist">${sorted(items.map(row(g)))}</div>`)).join('')
    // Ressources (eau, nature, équipements, énergie, carburant) : même page, même bouton de téléchargement.
    + RES_CATS.map(([g, items]) => groupFold('res:' + g, t(g === 'Eau' ? 'Eau dans la nature' : g),
      `<div class="plist">${sorted([...(g === 'Carburant' ? [line('Station-service', '#/carburants', meta ? nearby('amenity=fuel', from) : [], 'fuel')] : g === 'Alimentation' ? MAP_FOOD.map(row(g)) : []), ...(g === 'Carburant' ? [] : items).map(res(g))])}</div>`)).join(''), s);
  const get = $('#plget');
  if (get) get.onclick = () => { if (placesDownload()) renderMap(s); };
  // Premier téléchargement automatique, une fois, dès que réseau et position sont là.
  if (!meta && lastFix && !placesBusy && window.Maint && Maint.online() && !store.get('placesAuto', false)) {
    store.set('placesAuto', true);
    if (placesDownload()) return renderMap(s);
  }
  mapFix(() => { if (location.hash === '#/carte' || location.hash.startsWith('#/carte?s=')) renderMap(s); });
}
// Position GPS pour les distances : la page est redessinée à la première position reçue.
function mapFix(redraw) {
  let first = !lastFix;
  onFixSet(st => {
    if (st.lat == null) return;
    lastFixSet({ lat: st.lat, lon: st.lon });
    if (first) { first = false; redraw(); }
  });
  if (window.Offline) Offline.start();
}
// Détail d'un lieu : rupture et prix (stations-service, flux du ministère à moins de 150 m), enseigne, horaires.
function lieuDetail(x, tag) {
  if (tag !== 'amenity=fuel') return [x.brand && x.brand !== x.name ? x.brand : '', frHours(x.hours)].filter(Boolean).join(' · ');
  const outs = (store.get('carbuNear', null) || { list: [] }).list, prix = (store.get('carbuPrix', null) || { list: [] }).list;
  const o = outs.find(([, lat, lon]) => distM(x, { lat, lon }) < 150), p = prix.find(([lat, lon]) => distM(x, { lat, lon }) < 150);
  const price = p ? ['Gazole', 'E10', 'SP95', 'SP98'].map((l, i) => p[2 + i] ? `${carbuNom(l)} ${num(p[2 + i], 3)} €` : '').filter(Boolean).join(' · ') : '';
  return [o ? t('Rupture : {quoi}', { quoi: carbuNom(o[3].replace(/;/g, ', ')) }) : '', price, x.brand && x.brand !== x.name ? x.brand : '', frHours(x.hours)].filter(Boolean).join(' · ');
}
function renderPlaces([label, q, tag]) {
  const meta = placesMeta(), from = placesFrom(meta);
  const list = nearby(tag, from).slice(0, 60);
  const sub = x => escapeHtml(lieuDetail(x, tag)), nom = x => x.name || t(label);
  renderPage(t(label), `<div class="notes">
    ${list.length ? `<button class="btn wide" id="pvoir">${t('Voir sur la carte')}</button>` : ''}
    ${!meta ? placesStatus(meta, from) : list.length ? `<div class="plist places">${list.map((x, i) => `<div class="prow2"><button class="prow place" data-i="${i}">
      <span><b>${escapeHtml(nom(x))}</b>${placeWhere(x) ? `<small>${escapeHtml(placeWhere(x))}</small>` : ''}${sub(x) ? `<small>${sub(x)}</small>` : ''}</span>
      <span class="pd"><b>${fmtDist(x.d)}</b><small>${DIRS[Math.round(bearing(from, x) / 22.5) % 16]}</small></span></button>
      <a class="pmap" href="geo:${x.lat},${x.lon}?z=17&q=${x.lat},${x.lon}(${encodeURIComponent(nom(x))})" aria-label="${t('Itinéraire dans CoMaps')}">${icon('route')}</a></div>`).join('')}</div>
      <p class="attrib">${from.center ? `${t('Distances depuis le point téléchargé')} · ` : ''}${t('À vol d\x27oiseau')} · ${t('© contributeurs OpenStreetMap, ODbL')}</p>`
      : `<p class="empty">${t('Aucun lieu à moins de {n} km', { n: meta.r / 1000 })}</p>`}
  </div>`);
  document.querySelectorAll('.place').forEach(b => b.onclick = () => { const x = list[+b.dataset.i]; goToward(nom(x), x.lat, x.lon); });
  const voir = $('#pvoir');
  if (voir) voir.onclick = () => cartePoints(label, list.map(x => ({ lat: x.lat, lon: x.lon, name: nom(x), desc: lieuDetail(x, tag), c: label })));
  const get = $('#plget');
  if (get) get.onclick = () => { if (placesDownload()) renderPlaces([label, q, tag]); };
  mapFix(() => { if (location.hash.startsWith('#/carte?c=')) renderPlaces([label, q, tag]); });
}
// Horaires OpenStreetMap (« Mo-Fr 08:00-19:00; Sa 09:00-12:00 ») abrégés dans la langue choisie ; heures « 08:00 » en anglais.
function frHours(h) {
  if (!h) return '';
  if (h.trim() === '24/7') return LANGUE === 'en' ? '24/7' : '24 h/24';
  if (LANGUE === 'en') {
    const J = { Mo: 'Mon', Tu: 'Tue', We: 'Wed', Th: 'Thu', Fr: 'Fri', Sa: 'Sat', Su: 'Sun', PH: 'public holidays' };
    return h.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, d => J[d]).replace(/\boff\b/g, 'closed').replace(/;\s*/g, '; ').replace(/,(?=\S)/g, ', ').replace(/-/g, '–');
  }
  const D = { Mo: 'lun', Tu: 'mar', We: 'mer', Th: 'jeu', Fr: 'ven', Sa: 'sam', Su: 'dim', PH: 'fériés' };
  return h.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, d => D[d]).replace(/\boff\b/g, 'fermé').replace(/\b(\d\d):(\d\d)\b/g, (m, a, b) => `${+a} h${b === '00' ? '' : ' ' + b}`)
    .replace(/;\s*/g, ' ; ').replace(/,(?=\S)/g, ', ').replace(/-/g, '–');
}
// Toucher un lieu : Aller vers guide jusqu'au lieu ; la trace se démarre depuis Aller vers, si on le veut.
function goToward(name, lat, lon) {
  location.hash = `#/aller?lat=${lat}&lon=${lon}&n=${encodeURIComponent(name)}`;
}
const COMPASS = 'Boussole';

// Accès directs de l'accueil : [lien, icône, libellé]. L'utilisateur choisit lesquels et leur ordre.
function shortcuts() {
  return [
    ['#/manuel', 'book', MANUAL],
    ...(MED_IDS.length ? [[`#/c/${ENCYCLO}`, 'med', ENCYCLO_TITLE]] : []),
    ...(AUTO_IDS.length ? [[`#/c/${AUTO}`, 'leaf', AUTO_TITLE]] : []),
    ...toolShortcuts(),
  ];
}
// Chaque outil, onglets compris : la tuile d'un outil regroupé, puis ses autres onglets juste après.
const TAB_TILE = { '#/trace': ['route', 'Mes traces'], '#/carburants-prix': ['fuel', 'Carburant le moins cher'], '#/carburants-fav': ['fuel', 'Stations favorites'] };
function toolShortcuts() {
  const all = Object.fromEntries(TOOL_ALL.map(([h, k, l]) => [h, [k, l]]));
  return TOOL_LIST.filter(toolVu).flatMap(o => {
    const g = TOOL_TABS.find(([, tabs]) => tabs[0] === o[0]);
    return [o, ...(g ? g[1].slice(1).map(h => [h, ...(TAB_TILE[h] || all[h])]) : [])];
  });
}
// Raccourcis par défaut (refonte, lot 5) : préparation et sortie, sans doubler la navigation du bas.
const HOME_DEFAULT = ['#/meteo', '#/boussole', '#/points', '#/carte', '#/pims', '#/notes'];
// Deux rangées de quatre, toutes au choix ; le crayon au-dessus ouvre le choix.
const HOME_MAX = 8;
function homeTiles() {
  const all = Object.fromEntries(shortcuts().map(s => [s[0], s]));
  const list = [...new Set(store.get('home', HOME_DEFAULT).map(h => all[h] ? h : TOOL_MOVED[h] || h))];
  return list.filter(h => all[h]).slice(0, HOME_MAX).map(h => all[h]);
}

function renderHome() {
  const f = favs().filter(id => TITLE[id]);
  const tile = (href, k, label, cls = '') => `<a class="tile${cls}" href="${href}">${icon(k)}<span>${t(label)}</span></a>`;
  // Un point sur Outils et Applications tierces utiles tant qu'une application externe manque.
  const dot = missingApps().length ? ' dot' : '';
  $('#toc').innerHTML = '<div class="tiles">' +
    homeTiles().map(([h, k, l]) => tile(h, k, l, ['#/outils', '#/applis'].includes(h) ? dot : '')).join('') +
    // Tant qu'il reste une place : une seule tuile « Ajouter » (2.59), qui ouvre le choix des raccourcis.
    (homeTiles().length < HOME_MAX ? tile('#/accueil', 'plus', 'Ajouter', ' plus') : '') +
    '</div>';
  // Appui long sur un raccourci (2.0.7, à la place du crayon) : ouvre le choix des raccourcis.
  document.querySelectorAll('#toc .tile:not(.plus)').forEach(a => a.addEventListener('contextmenu', e => { e.preventDefault(); location.hash = '#/accueil'; }));
  $('#ann').innerHTML = annoncesNonLues().map(a => `<a class="ann" href="#/annonces?id=${encodeURIComponent(a.id)}"><b>${escapeHtml(a.titre || 'Offline')}</b><span>${escapeHtml(a.texte || '')}</span></a>`).join('');
  $('#dash').innerHTML = homeDash().join('');
  hudRender();
  // Troisième écran (2.0.43) : Veille nationale, agenda, tâches et favoris, à droite de l'accueil.
  $('#favs').innerHTML = f.length ? `<nav class="toc"><section><h2>${t('Favoris')}</h2>${f.map(id => chapterLink(id, TITLE[id])).join('')}</section></nav>` : '';
  requestAnimationFrame(homeHint);
}
// Flèche « la suite est plus bas » (2.0.5) : en bas au centre de l'accueil, tant que la page n'a pas défilé et qu'il reste
// du contenu sous l'écran ; un appui fait descendre d'un demi-écran.
function homeHint() {
  let b = document.getElementById('hint');
  if (!b) {
    b = document.createElement('button');
    b.id = 'hint'; b.className = 'scroll-hint'; b.setAttribute('aria-label', t('Voir la suite'));
    b.innerHTML = icon('chev-down');
    b.onclick = () => window.scrollBy({ top: innerHeight * 0.5, behavior: 'smooth' });
    document.body.append(b);
  }
  const reste = document.documentElement.scrollHeight - (window.scrollY + innerHeight);
  b.hidden = !(document.body.classList.contains('home') && window.scrollY < 40 && reste > 60);
}
addEventListener('resize', () => homeHint());

// ---------- Choix des accès directs ----------
function renderHomeEdit() {
  const sel = homeTiles(), chosen = sel.map(s => s[0]);
  // Accès choisis : dans l'ordre de l'accueil ; les autres par ordre alphabétique.
  const rest = shortcuts().filter(s => !chosen.includes(s[0])).sort((a, b) => t(a[2]).localeCompare(t(b[2]), LOCALE, { sensitivity: 'base' }));
  const full = chosen.length >= HOME_MAX;
  renderPage(t('Accès directs'), `<h2 class="wx-h">${t('Sur l’accueil')} <small>${chosen.length} / ${HOME_MAX}</small></h2>
    ${sel.length ? `<div class="plist ordre" id="hsel">${sel.map(([k, ic, label]) => ordreRow({ k, ic, label: t(label), on: true })).join('')}</div>` : ''}
    ${rest.length ? `<h2 class="wx-h">${t('Autres')}</h2><div class="plist ordre">${rest.map(([k, ic, label]) => ordreRow({ k, ic, label: t(label), on: false, grip: false, disabled: full })).join('')}</div>` : ''}`);
  document.querySelectorAll('.ordre .sw').forEach(b => b.onclick = () => {
    const h = b.closest('.ordre-r').dataset.k, y = window.scrollY, l = homeTiles().map(s => s[0]);
    store.set('home', l.includes(h) ? l.filter(x => x !== h) : [...l, h]);
    renderHomeEdit();
    window.scrollTo(0, y);
    const s = [...document.querySelectorAll('.ordre-r')].find(r => r.dataset.k === h);
    if (s) s.querySelector('.sw').focus({ preventScroll: true });
  });
  if (sel.length) ordreWire($('#hsel'), () => store.set('home', [...document.querySelectorAll('#hsel .ordre-r')].map(r => r.dataset.k)));
}

// ---------- Applications tierces utiles ----------
function renderApps() {
  const missing = new Set(missingApps().map(([p]) => p));
  renderPage(t('Applications conseillées'), `<div class="notice carte"><p>${t(APPS_NOTE)}</p>
    ${missing.size ? `<div class="actions"><button class="btn solid" id="getapps">${t('Tout installer')}</button></div>` : ''}</div>
    <div class="plist">${APPS.map(([p, n, d, alt]) => `<div class="app"><div><b>${n}</b><span>${d}</span></div>
      ${missing.has(p) ? `<button class="btn" data-p="${p}">${t('Installer')}</button>`
        : `<button class="btn solid" data-open="${[p, ...alt].join(',')}">${t('Ouvrir')}</button>`}</div>`).join('')}</div>`);
  const get = $('#getapps');
  if (get) get.onclick = () => installApps(missingApps());
  document.querySelectorAll('.app [data-p]').forEach(b => {
    b.onclick = () => installApps(APPS.filter(([p]) => p === b.dataset.p));
  });
  document.querySelectorAll('.app [data-open]').forEach(b => {
    b.onclick = () => window.Apps && Apps.open(b.dataset.open);
  });
}

