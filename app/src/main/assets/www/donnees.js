// Outils « Risques autour de moi », « Ressources autour de moi » et « Observatoire national ».
// Donnees.java télécharge des fichiers publics dans files/donnees/ ; ils sont résumés ici et gardés (store) pour
// être lus hors ligne. Si un téléchargement échoue, le résumé précédent reste tel quel.
// Chargé AVANT app.js : seulement des déclarations. Les fonctions d'app.js (renderPage, store, distM, toast…)
// ne sont appelées qu'à l'ouverture d'une page, une fois tous les scripts chargés.

// ---------- Commun ----------
const DATA_CB = {}, DATA_BUSY = {}, DATA_TOAST = {};
let dataPts = [];
// Progression de chaque outil : fichiers reçus sur fichiers attendus, octets reçus.
// later : nombre de fichiers des étapes suivantes, connus seulement après celle-ci.
const DATA_PROG = {};
const dataKey = id => id.startsWith('obs') ? 'observatoire' : id.startsWith('risques') ? 'risques' : id.startsWith('ressources') ? 'ressources' : id.startsWith('antennes') ? 'antennes' : id;
function dataFetch(id, list, cb, later = 0) {
  const k = dataKey(id), p = DATA_PROG[k] || (DATA_PROG[k] = { done: 0, bytes: 0 });
  p.doneBase = p.done; p.bytesBase = p.bytes; p.total = p.done + list.length + later;
  dataProgShow(k);
  if (!window.Donnees || !list.length) return cb({});
  DATA_CB[id] = cb;
  Donnees.fetch(id, JSON.stringify(list.map(([n, u, p]) => [n, u, p || ''])));
}
window.onDonnees = (id, r) => { const cb = DATA_CB[id]; delete DATA_CB[id]; if (cb) cb(r || {}); };
window.onDonneesProgress = (id, done, bytes) => {
  const k = dataKey(id), p = DATA_PROG[k];
  if (!p) return;
  p.done = p.doneBase + done; p.bytes = p.bytesBase + bytes;
  dataProgShow(k);
};
// Barre de progression : remplie selon les fichiers reçus ; un reflet la parcourt tant que ça tourne
// (le serveur OpenStreetMap prépare sa réponse pendant une minute sans rien envoyer).
function dataProgHtml(k) {
  const p = DATA_PROG[k];
  if (!DATA_BUSY[k] || !p) return '';
  const pct = p.total ? Math.min(100, p.done / p.total * 100) : 0;
  return `<div class="prog"><i style="width:${pct.toFixed(0)}%"></i></div><small class="prog-t">${t('{fait} sur {n} fichier|{fait} sur {n} fichiers', { fait: p.done, n: p.total })}${p.bytes ? ' · ' + fmtSize(p.bytes) : ''}</small>`;
}
function dataProgShow(k) {
  const row = document.querySelector(`[data-r="${k}"] .rprog`);
  if (row && refreshing && refreshing[k] === null) row.innerHTML = dataProgHtml(k) || '<div class="prog"></div>';
  const page = $('#dprog');
  if (page && page.dataset.k === k) page.innerHTML = dataProgHtml(k);
}
const dataOk = (r, n) => typeof r[n] === 'number';
// Page officielle d'une alerte : navigateur interne d'Offline (Navigateur.java), Internet nécessaire.
function openSource(url) {
  if (!url) return;
  if (window.Device && Device.openInternal) Device.openInternal(url);
  else window.open(url, '_blank');
}
function bindSources() {
  document.querySelectorAll('#content [data-src]').forEach(e => e.onclick = ev => { ev.preventDefault(); openSource(e.dataset.src); });
}
const src = url => url ? ` data-src="${escapeHtml(url)}"` : '';
function dataText(n) { try { return window.Donnees ? Donnees.read(n) : ''; } catch { return ''; } }
function dataJson(n) { try { return JSON.parse(dataText(n)); } catch { return null; } }
function dataInfo() { try { return window.Donnees ? JSON.parse(Donnees.info()) : {}; } catch { return {}; } }
// Position envoyée aux services : arrondie au centième de degré (environ 1 km). Les distances se calculent sur le téléphone.
const dRound = v => Math.round(v * 100) / 100;
function dataPos() {
  if (lastFix) return lastFix;
  const d = ownForecast();
  return d ? { lat: d.latitude, lon: d.longitude } : null;
}
const dDir = (a, b) => DIRS[Math.round(bearing(a, b) / 22.5) % 16];
const dataWhen = ms => { const d = new Date(ms); return t('{date}, {h} h {min}', { date: d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' }), h: d.getHours(), min: String(d.getMinutes()).padStart(2, '0') }); };
const fmtSize = n => n >= 1e6 ? t('{n} Mo', { n: num(n / 1e6, 1) }) : t('{n} ko', { n: Math.max(1, Math.round(n / 1e3)) });
function dataToast(k, text) {
  if (Date.now() - (DATA_TOAST[k] || 0) < 60000) return;
  DATA_TOAST[k] = Date.now();
  toast(text);
}
// Fin d'un téléchargement : ligne de Réseau, page redessinée si elle est ouverte.
function dataDone(k, ok, text) {
  DATA_BUSY[k] = false;
  refreshMark(k, ok, text);
  const page = { risques: '#/risques', ressources: '#/carte', observatoire: '#/observatoire', carburants: '#/carburants', antennes: '#/antennes' }[k];
  if (location.hash.startsWith(page) || (k === 'ressources' && location.hash.startsWith('#/carte'))) route();
  if (k === 'ressources' && window.carteLieuxMaj && location.hash.startsWith('#/map')) carteLieuxMaj();
}
function dataButton(k, sum, first) {
  return `<div class="actions"><button class="btn${sum ? '' : ' solid'}" id="dget"${DATA_BUSY[k] ? ' disabled' : ''}>${DATA_BUSY[k] ? t('Téléchargement…') : sum ? t('Actualiser') : first}</button></div>`
    + `<div id="dprog" data-k="${k}">${dataProgHtml(k)}</div>`;
}
function dataBind(start) {
  const b = $('#dget');
  if (b) b.onclick = () => { if (start()) route(); else toast(t('Position inconnue')); };
}
// Ligne d'un lieu : nom, détail, distance et direction ; un appui ouvre Aller vers.
function dataRow(x, from, sub) {
  dataPts.push(x);
  return `<button class="prow place" data-p="${dataPts.length - 1}"><span><b>${escapeHtml(x.name)}</b>${sub ? `<small>${escapeHtml(sub)}</small>` : ''}</span>
    <span class="pd"><b>${x.d < 30 ? t('Ici') : fmtDist(x.d)}</b><small>${x.d < 30 ? '' : dDir(from, x)}</small></span></button>`;
}
function dataRows() {
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const x = dataPts[+b.dataset.p]; goToward(x.name, x.lat, x.lon); });
}
// Points envoyés à CoMaps (fichier GPX, un repère par point).
function dataGpx(name, pts) {
  const e = s => escapeHtml(String(s || ''));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Offline" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${e(name)}</name></metadata>`
    + pts.map(p => `<wpt lat="${p.lat}" lon="${p.lon}"><name>${e(p.name)}</name>${p.desc ? `<desc>${e(p.desc)}</desc>` : ''}</wpt>`).join('') + '</gpx>';
}
function dataComaps(name, pts) {
  if (!pts.length) return '';
  return `<button class="btn wide" id="dmap">${t('Voir sur la carte')}</button>`;
}
function dataComapsBind(name, pts) {
  const b = $('#dmap');
  if (b) b.onclick = () => cartePoints(name, pts.map(p => ({ lat: p.lat, lon: p.lon, name: p.name, desc: p.desc || p.sub || '', c: CARTE_TYPES[name] ? name : '' })));
}
const radiusChips = (key, list, cur) => `<div class="chips">${list.map(km =>
  `<button class="chip${km === cur ? ' on' : ''}" data-rad="${km}">${km} km</button>`).join('')}</div>`;
function radiusBind(key) {
  document.querySelectorAll('[data-rad]').forEach(b => b.onclick = () => { store.set(key, +b.dataset.rad); route(); });
}
const DATA_FILES = { risques: 'r_', ressources: 's_', observatoire: 'o_', antennes: 'a_' };
const DATA_STORE = { risques: 'risk', ressources: 'res', observatoire: 'obs', antennes: 'ant' };

// ---------- Antennes autour de moi ----------
// Sites d'antennes de téléphonie (ANFR, observatoire 2G 3G 4G 5G) : une ligne par site, opérateur et bande.
// Regroupés ici par site : [lat, lon, hauteur, lieu, [[opérateur, '2G 4G 5G']…]]. 10 km autour de la position,
// moins en ville (5 000 lignes au plus par téléchargement).
const ANT_API = 'https://data.anfr.fr/d4c/api/records/1.0/search/?dataset=observatoire_2g_3g_4g';
const ANT_OPS = [['Orange', /orange/i], ['SFR', /sfr/i], ['Bouygues', /bouygues/i], ['Free', /free/i]];
const antOp = s => (ANT_OPS.find(([, re]) => re.test(s || '')) || [''])[0];
function antDownload() {
  if (!window.Donnees || DATA_BUSY.antennes) return false;
  const from = dataPos();
  if (!from) return false;
  DATA_BUSY.antennes = true;
  DATA_PROG.antennes = { done: 0, bytes: 0 };
  const ll = `${dRound(from.lat)},${dRound(from.lon)}`;
  dataFetch('antennes', [['a_n.json', `${ANT_API}&rows=1&geofilter.distance=${ll},10000`]], r1 => {
    const n = (dataOk(r1, 'a_n.json') && (dataJson('a_n.json') || {}).nhits) || 0;
    if (!dataOk(r1, 'a_n.json')) return dataDone('antennes', false, t('Pas de connexion'));
    const rad = n > 4500 ? Math.max(1500, Math.round(10000 * Math.sqrt(4500 / n) / 100) * 100) : 10000;
    dataFetch('antennes2', [['a_sites.json', `${ANT_API}&rows=5000&geofilter.distance=${ll},${rad}&fields=adm_lb_nom,generation,sup_id,coordonnees,sup_nm_haut,adr_lb_lieu,adr_lb_add1,statut`]],
      r2 => antProcess(from, r2, rad));
  }, 1);
  return true;
}
function antProcess(from, r, rad) {
  const d = dataOk(r, 'a_sites.json') ? dataJson('a_sites.json') : null;
  if (!d || !d.records) return dataDone('antennes', false, t('Pas de connexion'));
  const sites = new Map();
  for (const { fields: f } of d.records) {
    if (!f || !f.coordonnees || /projet/i.test(f.statut || '')) continue;
    const [lat, lon] = String(f.coordonnees).split(',').map(Number);
    if (!isFinite(lat) || !isFinite(lon)) continue;
    const s = sites.get(f.sup_id) || { lat: +lat.toFixed(5), lon: +lon.toFixed(5), h: parseFloat(String(f.sup_nm_haut || '').replace(',', '.')) || 0,
      lieu: (l => l.charAt(0).toUpperCase() + l.slice(1))(icpeNom(String(f.adr_lb_lieu || f.adr_lb_add1 || '').trim())), ops: {} };
    const op = antOp(f.adm_lb_nom) || f.adm_lb_nom || '';
    (s.ops[op] = s.ops[op] || new Set()).add(f.generation);
    sites.set(f.sup_id, s);
  }
  const list = [...sites.values()].map(s => [s.lat, s.lon, Math.round(s.h), s.lieu,
    Object.entries(s.ops).map(([o, g]) => [o, [...g].sort().join(' ')])]);
  store.set('ant', { at: Date.now(), lat: from.lat, lon: from.lon, rad, list });
  dataDone('antennes', true, t('À jour ({n} sites)', { n: list.length }));
}
// Sites près d'une position, avec distance ; op : un opérateur ou '' pour tous.
function antNear(from, op = '') {
  const s = store.get('ant', null);
  if (!s || !from) return [];
  return s.list.map(([lat, lon, h, lieu, ops]) => ({ lat, lon, h, lieu, ops, d: distM(from, { lat, lon }) }))
    .filter(x => !op || x.ops.some(([o]) => o === op)).sort((a, b) => a.d - b.d);
}
// Site probable de l'antenne utilisée : même opérateur, même génération, dans la fourchette de distance mesurée.
function antProbable(from, cell, opName) {
  const op = antOp(cell.op || opName), gen = cell.type;
  if (!op || cell.min == null) return [];
  const marge = Math.max(300, (cell.max - cell.min) / 2);
  return antNear(from, op).filter(x => x.ops.some(([o, g]) => o === op && g.includes(gen)) && x.d >= cell.min - marge && x.d <= cell.max + marge).slice(0, 3);
}

// ---------- Risques autour de moi ----------
function risqDownload() {
  if (!window.Donnees || DATA_BUSY.risques) return false;
  const from = dataPos();
  if (!from) { return false; }
  DATA_BUSY.risques = true;
  DATA_PROG.risques = { done: 0, bytes: 0 };
  const ll = `${dRound(from.lon)},${dRound(from.lat)}`, G = 'https://georisques.gouv.fr/api/v1/';
  dataFetch('risques', [
    ['r_icpe1.json', `${G}installations_classees?latlon=${ll}&rayon=20000&page_size=1000&page=1`],
    ['r_gaspar.json', `${G}gaspar/risques?latlon=${ll}`],
    ['r_tri.json', `${G}gaspar/tri?latlon=${ll}`],
    ['r_rga.json', `${G}rga?latlon=${ll}`],
    ['r_sis.json', `${G}ssp/conclusions_sis?latlon=${ll}&rayon=5000&page_size=100`],
    ['r_mvt.json', `${G}mvt?latlon=${ll}&rayon=5000&page_size=100`],
  ], r1 => {
    const p1 = dataOk(r1, 'r_icpe1.json') ? dataJson('r_icpe1.json') : null;
    const g = dataOk(r1, 'r_gaspar.json') ? dataJson('r_gaspar.json') : null;
    const insee = g && g.data && g.data[0] ? g.data[0].code_insee : '';
    const pages = p1 ? Math.min(p1.total_pages || 1, 5) : 1;
    const more = [];
    for (let i = 2; i <= pages; i++) more.push([`r_icpe${i}.json`, `${G}installations_classees?latlon=${ll}&rayon=20000&page_size=1000&page=${i}`]);
    if (insee) more.push(['r_radon.json', `${G}radon?code_insee=${insee}`], ['r_sismique.json', `${G}zonage_sismique?code_insee=${insee}`]);
    dataFetch('risques2', more, r2 => risqProcess(from, { ...r1, ...r2 }, pages, g));
  }, 2);
  return true;
}
// Point représentatif d'une géométrie GeoJSON : moyenne des sommets.
function geomPoint(geom) {
  const pts = [];
  const walk = c => { if (typeof c[0] === 'number') pts.push(c); else c.forEach(walk); };
  try { walk(geom.coordinates); } catch { return null; }
  if (!pts.length) return null;
  return { lon: pts.reduce((s, p) => s + p[0], 0) / pts.length, lat: pts.reduce((s, p) => s + p[1], 0) / pts.length };
}
function risqProcess(from, r, pages, g) {
  const old = store.get('risk', null);
  const ok = n => dataOk(r, n);
  if (!ok('r_icpe1.json') && !g) return dataDone('risques', false, t('Pas de connexion'));
  const same = old && distM(old, from) < 2000;
  const keep = k => same ? old[k] : null;
  const s = { at: Date.now(), lat: from.lat, lon: from.lon };
  // Installations classées : sans les établissements « Non ICPE » (hors classement), sauf SEVESO.
  let pagesOk = true;
  const icpe = [];
  for (let i = 1; i <= pages; i++) {
    const p = ok(`r_icpe${i}.json`) ? dataJson(`r_icpe${i}.json`) : null;
    if (!p || !p.data) { pagesOk = false; break; }
    for (const x of p.data) {
      if (x.latitude == null || x.longitude == null) continue;
      const sev = /haut/i.test(x.statutSeveso || '') ? 'H' : /bas/i.test(x.statutSeveso || '') ? 'B' : '';
      if (x.regime === 'Non ICPE' && !sev) continue;
      const type = [x.bovins || x.porcs || x.volailles ? 'Élevage' : '', x.carriere ? 'Carrière' : '', x.eolienne ? 'Éoliennes' : '', x.industrie ? 'Industrie' : ''].filter(Boolean).join(', ');
      icpe.push([(x.raisonSociale || '').replace(/^\[NC\]\s*/, '').trim() || 'Installation classée', x.regime || '', sev,
        +x.latitude.toFixed(5), +x.longitude.toFixed(5), x.commune || '', type, x.etatActivite || '']);
    }
  }
  s.icpe = pagesOk ? icpe : keep('icpe') || [];
  s.insee = g && g.data && g.data[0] ? g.data[0].code_insee : keep('insee') || '';
  s.commune = g && g.data && g.data[0] ? g.data[0].libelle_commune : keep('commune') || '';
  s.risques = g && g.data && g.data[0] ? (g.data[0].risques_detail || []).map(x => [x.num_risque, x.libelle_risque_long]) : keep('risques') || [];
  const tri = ok('r_tri.json') ? dataJson('r_tri.json') : null;
  s.tri = tri && tri.data ? tri.data.map(x => x.libelle_tri) : keep('tri') || [];
  const rga = ok('r_rga.json') ? dataJson('r_rga.json') : null;
  s.rga = rga && rga.exposition ? rga.exposition : keep('rga') || '';
  const rad = ok('r_radon.json') ? dataJson('r_radon.json') : null;
  s.radon = rad && rad.data && rad.data[0] ? rad.data[0].classe_potentiel : keep('radon') || '';
  const sis = ok('r_sismique.json') ? dataJson('r_sismique.json') : null;
  s.sismique = sis && sis.data && sis.data[0] ? sis.data[0].zone_sismicite : keep('sismique') || '';
  const sol = ok('r_sis.json') ? dataJson('r_sis.json') : null;
  s.sis = sol && sol.data ? sol.data.map(x => { const p = geomPoint(x.geom); return p ? [x.nom || 'Sol pollué', +p.lat.toFixed(5), +p.lon.toFixed(5), x.nom_commune || ''] : null; }).filter(Boolean) : keep('sis') || [];
  const mvt = ok('r_mvt.json') ? dataJson('r_mvt.json') : null;
  s.mvt = mvt && mvt.data ? mvt.data.filter(x => x.latitude != null).map(x => [x.type || 'Mouvement de terrain', x.lieu || x.commentaire_lieu || '', +x.latitude, +x.longitude, x.date_debut || '']) : keep('mvt') || [];
  store.set('risk', s);
  const complete = pagesOk && g && ok('r_tri.json') && ok('r_rga.json') && ok('r_sis.json') && ok('r_mvt.json');
  dataDone('risques', true, complete ? t('À jour ({n} installations)', { n: s.icpe.length }) : t('En partie à jour ({n} installations)', { n: s.icpe.length }));
}
// Installations classées (2.0.40) : rangées par danger (SEVESO), puis par activité ; le régime administratif
// est dit en mots simples, et les noms en majuscules de Géorisques sont réécrits en minuscules.
const ICPE_SIGLES = /^(SA|SAS|SASU|SARL|EURL|EARL|GAEC|SCEA|SCI|SNC|SEM|SPL|EDF|GRDF|RTE|SNCF|SITOM|SICTOM|SMICTOM|SIVOM|ICPE|ZI|ZA|II|III|IV)$/;
function icpeNom(n) {
  if (n !== n.toUpperCase()) return n;
  return n.toLowerCase().split(/(\s+|-|\(|\)|')/).map((w, i, a) => {
    if (ICPE_SIGLES.test(w.toUpperCase())) return w.toUpperCase();
    if (i && /^(de|du|des|la|le|les|et|d|l|en|sur|sous|aux|au)$/.test(w) && a.slice(0, i).join('').trim()) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join('');
}
// ---------- Ressources autour de moi ----------
// Eau, nature et services courants (culte, distributeurs, garages, salles, gymnases, poste) dans un rayon de 5 km,
// le reste dans un rayon de 15 km (OpenStreetMap, service Overpass).
// Rivières et canaux : distance jusqu'au point le plus proche de leur tracé. Ruisseaux, lacs et forêts : jusqu'au bord
// de leur rectangle englobant (tracés trop lourds à télécharger), pas jusqu'à leur centre.
const RES_CATS = [
  ['Eau', [
    ['Rivière ou canal', t => /^(river|canal)$/.test(t.waterway)], ['Ruisseau', t => t.waterway === 'stream'],
    ['Lac, étang ou réservoir', t => t.natural === 'water' || t.landuse === 'reservoir'], ['Source', t => t.natural === 'spring'],
    ['Château d\x27eau', t => t.man_made === 'water_tower'], ['Réservoir couvert', t => t.man_made === 'reservoir_covered'], ['Barrage', t => t.waterway === 'dam'],
  ]],
  ['Nature', [['Forêt ou bois', t => t.landuse === 'forest' || t.natural === 'wood'], ['Réserve naturelle', t => t.leisure === 'nature_reserve'], ['Verger', t => t.landuse === 'orchard']]],
  ['Alimentation', [['Marché', t => t.amenity === 'marketplace'], ['Vente à la ferme', t => t.shop === 'farm'],
    ['Moulin', t => t.craft === 'miller' || /^(watermill|windmill)$/.test(t.man_made)]]],
  ['Matériaux et outils', [['Déchetterie', t => t.amenity === 'recycling' && t.recycling_type === 'centre'],
    ['Bricolage ou quincaillerie', t => /^(doityourself|hardware)$/.test(t.shop)], ['Magasin agricole', t => t.shop === 'agrarian'],
    ['Scierie ou dépôt de bois', t => t.craft === 'sawmill' || t.industrial === 'sawmill' || t.shop === 'timber'],
    ['Garage auto', t => t.shop === 'car_repair'], ['Sport, chasse ou pêche', t => /^(sports|outdoor|hunting|fishing)$/.test(t.shop)]]],
  ['Abri et services', [['Salle des fêtes', t => t.amenity === 'community_centre'], ['Gymnase', t => /^(sports_hall|sports_centre)$/.test(t.leisure)],
    ['Lieu de culte', t => t.amenity === 'place_of_worship'], ['Bureau de poste', t => t.amenity === 'post_office'],
    ['Distributeur de billets', t => t.amenity === 'atm' || (t.amenity === 'bank' && t.atm === 'yes')], ['Vétérinaire', t => t.amenity === 'veterinary']]],
  ['Équipements', [['Gare', t => /^(station|halt)$/.test(t.railway) && !/^(subway|light_rail|funicular)$/.test(t.station)], ['Gendarmerie ou police', t => t.amenity === 'police'], ['Mairie', t => t.amenity === 'townhall'], ['Pont', t => t.man_made === 'bridge']]],
  ['Énergie', [['Centrale électrique', t => t.power === 'plant']]],
  ['Carburant', [['Station-service en rupture', null]]],
];
const RES_LIST = RES_CATS.flatMap(([, items]) => items);
const PLANT = { wind: 'éolien', solar: 'solaire', hydro: 'hydraulique', nuclear: 'nucléaire', gas: 'gaz', biomass: 'biomasse', biogas: 'biogaz', coal: 'charbon', oil: 'fioul', waste: 'déchets' };
const WATER = { lake: 'Lac', pond: 'Étang', reservoir: 'Réservoir', basin: 'Bassin', river: 'Rivière', oxbow: 'Bras mort', canal: 'Canal' };
// at : point choisi sur la carte (« Chercher ici ») ; sinon la position.
function resDownload(at) {
  if (!window.Donnees || DATA_BUSY.ressources) return false;
  const from = at || dataPos();
  if (!from) return false;
  DATA_BUSY.ressources = true;
  DATA_PROG.ressources = { done: 0, bytes: 0 };
  const A = `(around:5000,${dRound(from.lat)},${dRound(from.lon)})`, B = `(around:15000,${dRound(from.lat)},${dRound(from.lon)})`;
  const q = `[out:json][timeout:80];way[waterway~"^(river|canal)$"]${A};out tags geom qt;(way[waterway=stream]${A};wr[natural=water]${A};wr[landuse=reservoir]${A};`
    + `nwr[natural=spring]${A};nwr[man_made~"^(water_tower|reservoir_covered)$"]${A};nwr[waterway=dam]${A};wr[landuse=forest]${A};wr[natural=wood]${A};`
    + `wr[leisure=nature_reserve]${A};wr[landuse=orchard]${A};nwr[railway~"^(station|halt)$"]${B};nwr[amenity=police]${B};nwr[amenity=marketplace]${B};`
    + `nwr[shop=farm]${B};nwr[amenity=townhall]${B};nwr[amenity=recycling][recycling_type=centre]${B};nwr[craft=miller]${B};nwr[man_made~"^(watermill|windmill)$"]${B};`
    + `nwr[shop~"^(doityourself|hardware|agrarian|timber|sports|outdoor|hunting|fishing)$"]${B};nwr[craft=sawmill]${B};nwr[industrial=sawmill]${B};`
    + `nwr[amenity=veterinary]${B};nwr[shop=car_repair]${A};nwr[amenity~"^(community_centre|place_of_worship|post_office|atm)$"]${A};`
    + `nwr[amenity=bank][atm=yes]${A};nwr[leisure~"^(sports_hall|sports_centre)$"]${A};nwr[power=plant]${B};wr[man_made=bridge]${B};);out tags bb qt;`;
  dataFetch('ressources', [
    ['s_osm.json', 'https://overpass-api.de/api/interpreter', 'data=' + encodeURIComponent(q)],
    ['o_carbu.csv', CARBU_URL],
  ], r => resProcess(from, r));
  return true;
}
function resProcess(from, r) {
  const osm = dataOk(r, 's_osm.json') ? dataJson('s_osm.json') : null;
  if (!osm || !osm.elements) {
    if (dataOk(r, 'o_carbu.csv')) carbuNear(from);
    return dataDone('ressources', false, t('Pas de connexion'));
  }
  const items = [];
  for (const e of osm.elements) {
    const tg = e.tags || {};
    const cat = RES_LIST.find(([, test]) => test && test(tg));
    if (!cat) continue;
    let lat = e.lat, lon = e.lon;
    if (lat == null && e.geometry) {
      // Rivières et canaux : sommet du tracé le plus proche de la position.
      let best = Infinity;
      for (const g of e.geometry) { const d = distM(from, g); if (d < best) { best = d; lat = g.lat; lon = g.lon; } }
    }
    if (lat == null && e.bounds) {
      // Point du rectangle englobant le plus proche de la position.
      const b = e.bounds;
      lat = Math.min(Math.max(from.lat, b.minlat), b.maxlat);
      lon = Math.min(Math.max(from.lon, b.minlon), b.maxlon);
    }
    if (lat == null) continue;
    let extra = '';
    if (tg.power === 'plant') extra = PLANT[tg['plant:source']] || '';
    else if (tg.natural === 'water') extra = WATER[tg.water] || '';
    else if (tg.amenity === 'police') extra = /gendarmerie/i.test(tg['police:FR'] || tg.name || '') ? 'Gendarmerie' : '';
    else if (tg.intermittent === 'yes') extra = 'intermittent';
    else if (/^(watermill|windmill)$/.test(tg.man_made)) extra = tg.man_made === 'windmill' ? t('Moulin à vent') : t('Moulin à eau');
    else if (tg.amenity === 'place_of_worship') extra = { christian: 'Église', muslim: 'Mosquée', jewish: 'Synagogue', buddhist: 'Temple' }[tg.religion] || '';
    items.push([cat[0], tg.name || '', +lat.toFixed(5), +lon.toFixed(5), extra]);
  }
  store.set('res', { at: Date.now(), lat: from.lat, lon: from.lon, items });
  if (dataOk(r, 'o_carbu.csv')) carbuNear(from);
  dataDone('ressources', true, t('À jour ({n} ressources)', { n: items.length }));
}
function resNearby(cat, from) {
  if (cat === 'Station-service en rupture') {
    const c = store.get('carbuNear', null);
    return c ? c.list.map(([name, lat, lon, out]) => ({ name, lat, lon, sub: t('Rupture : {liste}', { liste: out.split(';').map(carbuNom).join(', ') }), d: distM(from, { lat, lon }) })).sort((a, b) => a.d - b.d) : [];
  }
  const s = store.get('res', null);
  if (!s) return [];
  return s.items.filter(x => x[0] === cat).map(([c, name, lat, lon, extra]) => {
    const n = name || t(extra && cat !== 'Ruisseau' ? extra : c);
    return { name: n, lat, lon, sub: [name && extra ? t(extra) : '', !name && extra === 'intermittent' ? t('intermittent') : ''].filter(Boolean).join(' · '), d: distM(from, { lat, lon }) };
  }).sort((a, b) => a.d - b.d);
}
// ---------- Observatoire national ----------
const LEVELS = ['Normal', 'Vigilance', 'Alerte', 'Critique'];
const CARBU_URL = 'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/exports/csv?select=id,latitude,longitude,adresse,ville,code_departement,carburants_disponibles,carburants_rupture_temporaire,carburants_rupture_definitive,gazole_prix,sp95_prix,e10_prix,sp98_prix,gazole_maj,sp95_maj,e10_maj,sp98_maj&delimiter=%7C';
const OBS_DOMAINS = [['elec', t('Électricité'), 'bolt'], ['carbu', t('Carburants'), 'fuel'], ['eau', t('Eau'), 'drop'], ['meteo', t('Météo'), 'meteo'], ['alim', t('Alimentation'), 'basket']];
// Délai au-delà duquel une donnée est périmée (grisée, sans niveau).
const OBS_STALE = { elec: 6 * 3600e3, carbu: 24 * 3600e3, eau: 48 * 3600e3, meteo: 30 * 3600e3, alim: 7 * 864e5 };
const MF_PHEN = { 1: 'Vent violent', 2: 'Pluie-inondation', 3: 'Orages', 4: 'Crues', 5: 'Neige-verglas', 6: 'Canicule', 7: 'Grand froid', 8: 'Avalanches', 9: 'Vagues-submersion' };
const VIGIEAU = { vigilance: [1, 'Vigilance'], alerte: [2, 'Alerte'], alerte_renforcee: [2, 'Alerte renforcée'], crise: [3, 'Crise'] };
// Zone la plus sévère de la commune.
const vigieauZone = z => z.map(x => ({ ...x, l: (VIGIEAU[x.niveauGravite] || [0, ''])[0] })).sort((a, b) => b.l - a.l)[0];
// Consigne entière, une ligne par ligne de l'arrêté : une exception est souvent écrite à la ligne suivante.
function vigieauTexte(s) {
  const l = String(s || '').split(/[\r\n\u2028\u2029]+/).map(x => x.replace(/\s+/g, ' ').trim()).filter(x => /[^-\s]/.test(x));
  return l.length === 1 ? l[0].replace(/^[-\s]+|[-\s]+$/g, '') : l.join('\n');
}
const vigieauUsages = zone => zone ? (zone.usages || []).map(u => [u.nom, vigieauTexte(u.description)]) : [];
// Avant la 2.60, seule la première ligne était enregistrée (pas de marque entier) : les consignes sont alors relues dans le
// dernier fichier reçu, s'il décrit la même zone.
function vigieauLues(w) {
  if (w.entier) return w.usages;
  const z = dataJson('o_vigieau.json'), zone = Array.isArray(z) ? vigieauZone(z) : null;
  return zone && zone.nom === w.zone ? vigieauUsages(zone) : w.usages;
}
// VigiEau envoie parfois la même consigne deux fois : dans un seul texte, séparée par une virgule, ou sur deux lignes d'usage
// identiques. Elle est montrée une fois, seulement si les deux textes entiers sont les mêmes : une heure, une zone ou un
// type d'eau différents gardent les deux. La donnée enregistrée ne change pas.
const vigieauCle = s => s.replace(/\s+/g, ' ').replace(/[’`]/g, "'").replace(/^[\s.;]+|[\s.;]+$/g, '').toLowerCase();
function vigieauUneFois(s) {
  const p = s.split(',');
  for (let n = 1; n <= p.length / 2; n++) {
    if (p.length % n) continue;
    const l = [];
    for (let i = 0; i < p.length; i += n) l.push(p.slice(i, i + n).join(','));
    if (vigieauCle(l[0]) && l.every(x => vigieauCle(x) === vigieauCle(l[0]))) return l[0].trim();
  }
  return s;
}
function vigieauSansDouble(usages) {
  const vus = new Set();
  return usages.map(([n, txt]) => [n, vigieauUneFois(txt || '')]).filter(([n, txt]) => {
    const k = `${vigieauCle(n || '')}\n${vigieauCle(txt)}`;
    return !vus.has(k) && vus.add(k);
  });
}
const FILIERES = [['nucleaire', t('Nucléaire'), '#e3a21a'], ['hydraulique', t('Hydraulique'), '#2f7fc1'], ['eolien', t('Éolien'), '#5fb3a1'], ['solaire', t('Solaire'), '#f2c200'],
  ['gaz', t('Gaz'), '#c0504d'], ['bioenergies', t('Bioénergies'), '#6aa84f'], ['charbon', t('Charbon'), '#555'], ['fioul', t('Fioul'), '#8e6c8a']];
const depOf = insee => !insee ? '' : insee.startsWith('97') ? insee.slice(0, 3) : insee.slice(0, 2);

// Titre d'un rappel (RappelConso) : le nom du produit (libelle) et la marque ; sans nom parlant, la sous-catégorie.
// Relevé d'avant la 2.60, ou champ absent : la référence sert de nom si elle est parlante (« sachet 100g » ne l'est pas).
// Rien n'est corrigé : seuls les codes à rallonge quittent le titre, et la référence entière reste affichée dessous.
const RAPPEL_VIDE = /^(?:sachets?|barquettes?|bo[iî]tes?|pots?|bouteilles?|cartons?|paquets?|seaux?|poches?|lots?|produits?|articles?|r[eé]f(?:[eé]rences?)?|pi[eè]ces?|portions?|unit[eé]s?|vrac|environ|poids|variables?|tous?|toutes|les|des|de|du|la|le|et|en|x|par|voir|cf|liste|jointe?|fiche|autres?|divers(?:es)?|nsp|sans|marque|code|barre|ean|gtin|ddm|dlc|dluo|numeros?|num[eé]ros?|format|kgs?|grs?|grammes?|litres?|cl|ml|mg)$/i;
const rappelNom = s => String(s || '').replace(/\s*¤+\s*/g, ', ').replace(/^\d{5,}\s*[-–:]?\s+/, '').replace(/(?:\s+(?:gtin|ean)\s*:?)?\s+\d{8,14}(?!\d)/gi, '').replace(/\s+/g, ' ').replace(/^[\s,;.\-–]+|[\s,;\-–]+$/g, '');
const rappelParle = s => (s.match(/\p{L}{3,}/gu) || []).some(m => !RAPPEL_VIDE.test(m));
const rappelMaj = s => s.replace(/^\p{Ll}(?=[\p{L}’'])/u, c => c.toUpperCase());
// Marque absente (« sans marque », « / »…) : ''. Majuscule seulement si la marque n'est faite que de mots.
const rappelMarque = s => /^(?:(?:sans|aucune?|pas de)(?: marques?)?\.?|n\/?a|non (?:concerné|applicable)e?|pas concerné|neutre|[\s/.\-]*)$/i.test(s.trim()) ? '' : /^\p{L}[\p{L}\s’'&-]{2,}$/u.test(s.trim()) ? rappelMaj(s.trim()) : s.trim();
function rappelTitre(ref, brand, cat, lib) {
  const plat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const marque = rappelMarque(brand), x = rappelNom(lib || ref);
  // Nom réduit à la marque (« manicamp ») : la sous-catégorie dit de quoi il s'agit.
  const nom = rappelParle(x) && !(plat(x) === plat(marque) && !/\s/.test(x)) ? rappelMaj(x) : '';
  const reference = String(ref || '').replace(/\s*¤+\s*/g, ' · ').replace(/^ · | · $/g, '').trim();
  return { nom, cat: rappelMaj(cat || ''), marque: marque && !` ${plat(nom)} `.includes(` ${plat(marque)} `) ? marque : '', reference: [nom, marque].some(x => x && plat(x) === plat(reference)) ? '' : reference };
}
function obsDownload() {
  if (!window.Donnees || DATA_BUSY.observatoire) return false;
  DATA_BUSY.observatoire = true;
  DATA_PROG.observatoire = { done: 0, bytes: 0 };
  const from = dataPos();
  const O = 'https://odre.opendatasoft.com/api/explore/v2.1/catalog/datasets/';
  const now = new Date(), ym = d => `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/`;
  const MF = 'https://files.data.gouv.fr/meteofrance/data/vigilance/metropole/';
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const list = [
    ['o_eco2mix.json', `${O}eco2mix-national-tr/records?limit=100&order_by=date_heure%20desc&where=consommation%20is%20not%20null&select=date_heure,consommation,nucleaire,hydraulique,eolien,solaire,gaz,charbon,fioul,bioenergies,ech_physiques`],
    ['o_ecowatt.json', `${O}nouveau_signal_ecowatt/records?limit=6&order_by=date%20desc&select=date,couleur_du_jour`],
    ['o_carbu.csv', CARBU_URL],
    ['o_rappel.json', 'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/rappelconso-v2-gtin-espaces/records?limit=40&order_by=date_publication%20desc&where=categorie_produit%3D%22alimentation%22&select=date_publication,modeles_ou_references,marque_produit,sous_categorie_produit,motif_rappel,zone_geographique_de_vente,lien_vers_la_fiche_rappel,include(libelle)'],
    ['o_vigicrues.json', 'https://www.vigicrues.gouv.fr/services/InfoVigiCru.geojson'],
    ['o_mf_mois.html', MF + ym(now)],
    ['o_mf_prec.html', MF + ym(prev)],
  ];
  const risk = store.get('risk', null);
  const insee0 = from && risk && risk.insee && distM(risk, from) < 2000 ? risk.insee : '';
  if (from && !insee0) list.push(['o_commune.json', `https://georisques.gouv.fr/api/v1/gaspar/risques?latlon=${dRound(from.lon)},${dRound(from.lat)}`]);
  dataFetch('obs', list, r1 => {
    const c = dataOk(r1, 'o_commune.json') ? dataJson('o_commune.json') : null;
    const insee = insee0 || (c && c.data && c.data[0] ? c.data[0].code_insee : '') || (store.get('obs', {}) || {}).insee || '';
    // Vigilance Météo-France : dernier jour, puis dernière heure publiés dans l'archive data.gouv.fr.
    const hrefs = n => [...dataText(n).matchAll(/href="([^"]+\/)"/g)].map(m => m[1]).filter(h => /\/\d+\/$/.test(h));
    const days = dataOk(r1, 'o_mf_mois.html') && hrefs('o_mf_mois.html').length ? hrefs('o_mf_mois.html') : dataOk(r1, 'o_mf_prec.html') ? hrefs('o_mf_prec.html') : [];
    const day = days.sort().pop();
    const list2 = [];
    if (day) list2.push(['o_mf_jour.html', 'https://files.data.gouv.fr' + day]);
    if (from && insee) list2.push(['o_vigieau.json', `https://api.vigieau.gouv.fr/api/zones?lon=${dRound(from.lon)}&lat=${dRound(from.lat)}&commune=${insee}&profil=particulier&zoneType=SUP`]);
    dataFetch('obs2', list2, r2 => {
      const times = dataOk(r2, 'o_mf_jour.html') ? hrefs('o_mf_jour.html').sort().reverse() : [];
      // Certains dossiers n'ont que les textes, sans la carte (vu le 5 novembre 2026 à 17 h 52) :
      // on remonte aux dossiers précédents du jour, cinq au plus.
      const tryMf = i => {
        const heure = times[i];
        dataFetch('obs3', heure ? [['o_mf.json', 'https://files.data.gouv.fr' + heure + 'CDP_CARTE_EXTERNE.json']] : [], r3 => {
          const p = dataOk(r3, 'o_mf.json') ? (dataJson('o_mf.json') || {}).product : null;
          if (heure && !(p && p.periods) && i < 4 && times[i + 1]) return tryMf(i + 1);
          obsProcess(from, insee, { ...r1, ...r2, ...r3 });
        });
      };
      tryMf(0);
    }, 1);
  }, 3);
  return true;
}
// Stations du flux officiel (coordonnées × 100 000), ruptures temporaires.
function carbuRows() {
  return dataText('o_carbu.csv').split('\n').slice(1).map(l => l.split('|')).filter(f => f.length >= 9 && f[1]);
}
function carbuNear(from) {
  const list = [], prix = [], favs = store.get('carbuFav', []);
  for (const f of carbuRows()) {
    const p = { lat: +f[1] / 1e5, lon: +f[2] / 1e5 };
    if (!isFinite(p.lat)) continue;
    const dist = distM(from, p);
    // Prix : stations à moins de 30 km, et favorites où qu'elles soient. Euros par litre, dates en millisecondes.
    if (f.length >= 13 && (dist <= 30000 || favs.includes(f[0])) && [9, 11, 10, 12].some(i => +f[i] > 0))
      prix.push([+p.lat.toFixed(5), +p.lon.toFixed(5), +f[9] || 0, +f[11] || 0, +f[10] || 0, +f[12] || 0, f[0], f[4] || '', f[3] || '', f[7] || '',
        Date.parse(f[13]) || 0, Date.parse(f[15]) || 0, Date.parse(f[14]) || 0, Date.parse(f[16]) || 0]);
    if (!f[7] || dist > 15000) continue;
    list.push([`${f[4] || ''}${f[3] ? ' · ' + f[3] : ''}`.trim(), +p.lat.toFixed(5), +p.lon.toFixed(5), f[7]]);
  }
  store.set('carbuNear', { at: Date.now(), list });
  store.set('carbuPrix', { at: Date.now(), list: prix });
}
function obsProcess(from, insee, r) {
  const old = store.get('obs', null) || {};
  const s = { ...old, at: Date.now(), insee: insee || old.insee || '', dep: depOf(insee) || old.dep || '' };
  let got = 0, tried = 0, carbuDone = false;
  const step = (n, fn) => { tried++; if (!dataOk(r, n)) return; try { if (fn() !== false) got++; } catch {} };
  step('o_eco2mix.json', () => {
    const rows = (dataJson('o_eco2mix.json') || {}).results || [];
    if (!rows.length) return false;
    const last = rows[0];
    s.elec = { t: Date.parse(last.date_heure), conso: last.consommation, ech: last.ech_physiques || 0,
      prod: Object.fromEntries(FILIERES.map(([k]) => [k, Math.max(0, last[k] || 0)])),
      hist: rows.slice().reverse().map(x => [Date.parse(x.date_heure), x.consommation]) };
  });
  step('o_ecowatt.json', () => {
    const rows = (dataJson('o_ecowatt.json') || {}).results || [];
    if (!rows.length) return false;
    s.ecowatt = rows.map(x => [x.date, +x.couleur_du_jour]).sort();
  });
  step('o_carbu.csv', () => {
    const rows = carbuRows();
    if (rows.length < 1000) return false;
    const stat = list => {
      const gz = list.filter(f => /Gazole/.test(f[6] + ';' + f[7]));
      const ess = list.filter(f => /SP95|E10|SP98/.test(f[6] + ';' + f[7]));
      // Prix moyens : gazole, E10, SP95, SP98.
      const avg = i => { const v = list.map(f => +f[i]).filter(x => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
      return { n: list.length, px: [9, 11, 10, 12].map(avg), gz: gz.length ? gz.filter(f => /Gazole/.test(f[7])).length / gz.length : 0,
        ess: ess.length ? ess.filter(f => !/SP95|E10|SP98/.test(f[6])).length / ess.length : 0 };
    };
    s.carbu = { t: Date.now(), fr: stat(rows), dep: s.dep ? stat(rows.filter(f => f[5] === s.dep)) : null };
    const h = store.get('obsHist', []);
    // [date, gazole France, gazole département, sans essence France, sans essence département]
    h.push([Date.now(), s.carbu.fr.gz, s.carbu.dep ? s.carbu.dep.gz : null, s.carbu.fr.ess, s.carbu.dep ? s.carbu.dep.ess : null]);
    store.set('obsHist', h.slice(-60));
    if (from) { carbuNear(from); carbuDone = true; }
  });
  refreshMark('carburants', carbuDone, carbuDone ? t('À jour') : from ? t('Pas de connexion') : t('Position inconnue'));
  step('o_rappel.json', () => {
    const rows = (dataJson('o_rappel.json') || {}).results || [];
    if (!rows.length) return false;
    s.alim = { t: Date.now(), list: rows.map(x => [Date.parse(x.date_publication), x.modeles_ou_references || '', x.marque_produit || '', x.motif_rappel || '', x.sous_categorie_produit || '', x.zone_geographique_de_vente || '', x.lien_vers_la_fiche_rappel || '', x.libelle || '']) };
  });
  step('o_vigicrues.json', () => {
    const g = dataJson('o_vigicrues.json');
    if (!g || !g.features) return false;
    const count = [0, 0, 0, 0];
    const near = [];
    for (const f of g.features) {
      const lvl = Math.max(0, Math.min(3, (+f.properties.NivInfViCr || 1) - 1));
      count[lvl]++;
      if (!from) continue;
      let d = Infinity;
      const walk = c => { if (typeof c[0] === 'number') { const x = distM(from, { lat: c[1], lon: c[0] }); if (x < d) d = x; } else c.forEach(walk); };
      walk(f.geometry.coordinates);
      if (d <= 30000) near.push([f.properties.lbentcru || '', lvl, Math.round(d), f.properties.cdensup_1 || '']);
    }
    s.crues = { t: Date.now(), count, near: near.sort((a, b) => a[2] - b[2]) };
    // Le gros fichier n'est plus utile une fois résumé.
    Donnees.remove('o_vigicrues');
  });
  if (from) step('o_vigieau.json', () => {
    const z = dataJson('o_vigieau.json');
    if (!Array.isArray(z)) return false;
    const zone = vigieauZone(z);
    s.vigieau = { t: Date.now(), lvl: zone ? zone.l : 0, label: zone ? (VIGIEAU[zone.niveauGravite] || [0, zone.niveauGravite])[1] : 'Pas de restriction',
      zone: zone ? zone.nom : '', fichier: zone && zone.arrete ? zone.arrete.cheminFichier || '' : '', debut: zone && zone.arrete ? zone.arrete.dateDebutValidite : '', fin: zone && zone.arrete ? zone.arrete.dateFinValidite : '',
      entier: 1, usages: vigieauUsages(zone) };
  });
  step('o_mf.json', () => {
    const p = (dataJson('o_mf.json') || {}).product;
    if (!p || !p.periods) return false;
    const per = e => p.periods.find(x => x.echeance === e);
    const dom = (pe, id) => pe && pe.timelaps && pe.timelaps.domain_ids.find(x => x.domain_id === id);
    const J = per('J'), J1 = per('J1');
    const d = dom(J, s.dep), d1 = dom(J1, s.dep), fra = dom(J, 'FRA');
    s.meteo = { t: Date.parse(p.update_time), fra: fra ? fra.max_color_id : null, dep: d ? d.max_color_id : null, dep1: d1 ? d1.max_color_id : null,
      phen: d ? d.phenomenon_items.filter(x => x.phenomenon_max_color_id > 1).map(x => [MF_PHEN[x.phenomenon_id] || '', x.phenomenon_max_color_id]) : [],
      text: J && J.text_items && J.text_items.text ? J.text_items.text.join(' ') : '',
      // Couleur de chaque département (1 vert à 4 rouge), aujourd'hui et demain, pour la carte.
      map: Object.fromEntries([['J', J], ['J1', J1]].map(([k, pe]) => [k, pe && pe.timelaps ? Object.fromEntries(pe.timelaps.domain_ids
        .filter(x => /^(\d\d|2A|2B)$/.test(x.domain_id)).map(x => [x.domain_id, x.max_color_id])) : {}])) };
  });
  store.set('obs', s);
  homeStats(new Date());
  // Veille horaire (app fermée) : position arrondie au km et niveaux complets, pour notifier une aggravation.
  if (window.Veille) try {
    if (from) Veille.setup(s.dep || '', s.insee || '', dRound(from.lat), dRound(from.lon));
    const L = obsLevels(s);
    // Météo notifiée seulement pour le département (la couleur nationale est celle du département le plus touché).
    if (s.meteo && s.meteo.dep == null) delete L.meteo;
    const W = Object.fromEntries(['elec', 'carbu', 'meteo'].map(k => [k, L[k] && typeof L[k][0] === 'number' ? L[k][0] : null]));
    // Eau : VigiEau seul, comme la veille horaire ; les crues à part (vérifiées seulement ici).
    const ok = (k, ms) => ms && Date.now() - ms < OBS_STALE[k];
    W.eau = s.vigieau && ok('eau', s.vigieau.t) ? s.vigieau.lvl : null;
    W.crues = s.crues && ok('eau', s.crues.t) ? (s.crues.near.length ? Math.max(...s.crues.near.map(x => x[1])) : 0) : null;
    Veille.levels(JSON.stringify(W));
  } catch {}
  dataDone('observatoire', got > 0, !got ? t('Pas de connexion') : got < tried ? t('En partie à jour ({n} sur {total})', { n: got, total: tried }) : t('À jour'));
}
// Niveau de chaque domaine : [niveau 0-3 ou null, chiffre clé, date de la donnée]. Règles : sources/Observatoire.md.
function obsLevels(s) {
  const fresh = (k, ms) => ms && Date.now() - ms < OBS_STALE[k];
  const out = {};
  if (s.elec) {
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    // Signal du jour, sinon celui de la veille (le jeu de données ODRE a parfois un jour de retard).
    const yest = new Date(Date.now() - 864e5 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const ew = (s.ecowatt || []).find(([d]) => d === today) || (s.ecowatt || []).find(([d]) => d === yest);
    const lvl = ew ? (ew[1] >= 3 ? 3 : ew[1] === 2 ? 2 : 0) : null;
    out.elec = [fresh('elec', s.elec.t) ? lvl : null, `${num(s.elec.conso / 1000, 1)} GW`, s.elec.t];
  }
  if (s.carbu) {
    // Niveau : le plus élevé des deux, gazole (seuils 12, 20, 35 %) et essence (18, 28, 40 %), sources/Observatoire.md.
    const c = s.carbu.dep || s.carbu.fr, v = c.gz;
    const lg = v >= 0.35 ? 3 : v >= 0.2 ? 2 : v >= 0.12 ? 1 : 0;
    const le = c.ess == null ? 0 : c.ess >= 0.4 ? 3 : c.ess >= 0.28 ? 2 : c.ess >= 0.18 ? 1 : 0;
    const lvl = Math.max(lg, le);
    out.carbu = [fresh('carbu', s.carbu.t) ? lvl : null, `${t('Gazole en rupture : {n} %', { n: Math.round(v * 100) })}${c.ess != null ? `\n${t('Essence en rupture : {n} %', { n: Math.round(c.ess * 100) })}` : ''}`, s.carbu.t];
  }
  if (s.vigieau || s.crues) {
    const near = s.crues && s.crues.near.length ? Math.max(...s.crues.near.map(x => x[1])) : 0;
    const lvl = Math.max(s.vigieau ? s.vigieau.lvl : 0, near);
    const releve = Math.min(...[s.vigieau && s.vigieau.t, s.crues && s.crues.t].filter(Boolean));
    out.eau = [fresh('eau', releve) ? lvl : null, s.vigieau && s.vigieau.lvl ? t('Restrictions : {niveau}', { niveau: t(s.vigieau.label).toLowerCase() }) : near ? t('Vigilance crues') : t('Pas de restriction'), releve];
  }
  if (s.meteo) {
    const c = s.meteo.dep != null ? s.meteo.dep : s.meteo.fra;
    out.meteo = [fresh('meteo', s.meteo.t) && c ? Math.max(0, c - 1) : null, s.meteo.dep != null ? t('Département {dep}', { dep: s.dep }) : 'France', s.meteo.t];
  }
  if (s.alim) {
    const week = s.alim.list.filter(x => Date.now() - x[0] < 7 * 864e5).length;
    out.alim = ['info', t('{n} rappel en 7 jours|{n} rappels en 7 jours', { n: week }), s.alim.t];
  }
  return out;
}
const lvlClass = l => l === 'info' ? 'lvl-i' : l == null ? 'lvl-na' : `lvl-${l}`;
const lvlText = l => t(l === 'info' ? 'Information' : l == null ? 'Non disponible' : LEVELS[l]);
