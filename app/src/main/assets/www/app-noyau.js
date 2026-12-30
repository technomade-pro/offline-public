// Chapitres du manuel, rangés par priorité de survie (règle des 3 : minutes sans soins vitaux, heures sans abri,
// jours sans eau, semaines sans nourriture), puis sécurité, secours et durée.
const GROUPS = [
  ['Commencer', [
    ['Introduction', 'Introduction'],
  ]],
  ['1 · Urgence vitale', [
    ['Medicine', 'Soigner en milieu isolé'],
    ['Crises', 'Crises en France'],
  ]],
  ['2 · Se protéger', [
    ['Shelter', 'Abris'],
    ['Fire', 'Feu'],
    ['Cold', 'Froid'],
    ['Desert', 'Désert'],
    ['Tropical', 'Milieu tropical'],
    ['Sea', 'Mer'],
  ]],
  ['3 · Boire', [
    ['Water', 'Eau'],
  ]],
  ['4 · Manger', [
    ['Food', 'Nourriture'],
    ['Plants', 'Plantes utiles'],
    ['Poisonous-Plants', 'Plantes toxiques'],
    ['FishAndMollusks', 'Poissons et mollusques toxiques'],
  ]],
  ['5 · Se mettre en sécurité', [
    ['Animals', 'Animaux dangereux'],
    ['DangerousArthropods', 'Arthropodes dangereux'],
    ['HostileAreas', 'Zones hostiles'],
    ['People', 'Contact avec la population'],
    ['ManMadeHazards', 'Dangers d’origine humaine'],
    ['Weapons', 'Armes'],
    ['Self-defense', 'Autodéfense'],
    ['Camouflage', 'Camouflage'],
  ]],
  ['6 · Être secouru et se déplacer', [
    ['Signaling', 'Signalisation'],
    ['DirectionFinding', 'Orientation'],
    ['WaterCrossing', 'Franchir un cours d’eau'],
    ['BlackoutDriving', 'Conduite tous feux éteints'],
  ]],
  ['7 · Tenir dans la durée', [
    ['Psychology', 'Psychologie'],
    ['Planning', 'Préparation'],
    ['Kits', 'Kits de survie'],
    ['Tools', 'Outils et équipement'],
    ['MultiTool', 'Multi-outil'],
    ['RopesAndKnots', 'Cordes et nœuds'],
    ['Power', 'Énergie'],
    ['Apps', 'Applications'],
    ['CarRepair', 'Dépannage auto'],
    ['BasicMechanicalSkills', 'Mécanique de base'],
  ]],
  ['À propos', [
    ['Guide', 'Mode d’emploi'],
    ['Credits', 'Crédits et licence'],
  ]],
];

const MED = window.MED || { cats: [], art: {} };
const MED_IDS = MED.cats.flatMap(([, ids]) => ids);
const ENCYCLO = 'Encyclopedie';
// Noms courts des encyclopédies (refonte, lot 6, T6).
const MANUAL = 'Survie';
const ENCYCLO_TITLE = 'Santé';
// Encyclopédie de l'autonomie : catégories marquées « auto » dans le même index (tools/autonomie-articles.json).
const AUTO = 'Autonomie';
const AUTO_TITLE = 'Autonomie';
const encOf = id => (MED.cats.find(([, ids]) => ids.includes(id)) || [])[2] || '';
const AUTO_IDS = MED.cats.filter(c => c[2] === 'auto').flatMap(([, ids]) => ids);
const ABOUT = 'À propos';
const CHAPTERS = GROUPS.flatMap(([, list]) => list).filter(([id]) => CONTENT[id]).map(([id, l]) => [id, t(l)]);
const TITLE = Object.fromEntries([...CHAPTERS, ...MED_IDS.map(id => [id, MED.art[id].t])]);
if (MED_IDS.length) TITLE[ENCYCLO] = t(ENCYCLO_TITLE);
if (AUTO_IDS.length) TITLE[AUTO] = t(AUTO_TITLE);
const $ = s => document.querySelector(s);

const store = {
  get(k, d) {
    try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; }
  },
  set(k, v) {
    // Import à terminer : une saisie serait remplacée à la reprise, elle est donc refusée et signalée.
    if (window.importAttente && !BACKUP_SKIP.test(k)) { if (BACKUP_USER.includes(k)) toast(t('Import à terminer : rien n’est enregistré')); return; }
    try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  },
};

const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Repli caractère par caractère, avec la position d'origine de chaque caractère replié.
function foldMap(text) {
  const orig = [...text], map = [];
  let folded = '';
  orig.forEach((ch, i) => {
    const f = fold(ch).replace(/’/g, "'");
    folded += f;
    for (let k = 0; k < f.length; k++) map.push(i);
  });
  return { orig, folded, map };
}
const escapeHtml =s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- Thème ----------
// Le thème est toujours posé sur <html data-theme> : choix de l'utilisateur, sinon réglage du système (suivi en direct).
// style.css n'a ainsi qu'un seul bloc de couleurs sombres.
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
// Trois réglages indépendants (2.50) : thème (clair, sombre, nuit rouge ; absent = automatique), couleur (absente = or, depuis la 2.58 ;
// sans effet en nuit rouge) et lisibilité (absente = normale). Les anciens thèmes de couleur de la 2.0.41 sont convertis
// au premier lancement par le script de index.html.
function applyTheme() {
  const d = document.documentElement, c = store.get('couleur', null), l = store.get('lisib', null);
  d.dataset.theme = store.get('theme', null) || (darkQuery.matches ? 'dark' : 'light');
  if (c && d.dataset.theme !== 'night') d.dataset.couleur = c; else delete d.dataset.couleur;
  const f = fondChoisi();
  if (f !== 'actuel' && d.dataset.theme !== 'night') d.dataset.fond = f; else delete d.dataset.fond;
  if (l) d.dataset.lisib = l; else delete d.dataset.lisib;
  // Carte ouverte en mode Auto : jour ou nuit selon le thème (carte.js).
  if (window.onThemeCarte) window.onThemeCarte();
  barresSysteme();
}
// Barres d'Android fondues dans Offline (2.0.34, demande de Jim) : couleur de la barre d'Offline voisine (orange et
// icônes blanches en thème clair, fond sombre et icônes claires sinon) ; téléphone couché sans barres d'Offline,
// couleur du fond de page. Revu à chaque changement de thème, d'orientation ou de barres (classe de body).
let barresVues = '';
function barresSysteme() {
  if (!window.Systeme) return;
  const light = document.documentElement.dataset.theme === 'light', css = getComputedStyle(document.documentElement);
  const fond = matchMedia('(orientation: landscape)').matches && !document.body?.classList.contains('mbarres');
  const clair = fond && light, couleur = css.getPropertyValue(fond ? '--bg' : '--bar').trim();
  if (barresVues === clair + couleur) return;
  barresVues = clair + couleur;
  try { Systeme.barres(clair, couleur); } catch { }
}
matchMedia('(orientation: landscape)').addEventListener('change', barresSysteme);
new MutationObserver(barresSysteme).observe(document.body, { attributes: true, attributeFilter: ['class'] });
function toggleTheme() {
  store.set('theme', document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  applyTheme();
}
// Choix explicite : 'light', 'dark', 'night' (nuit rouge, lot 7) ou 'auto' (suit le réglage du téléphone, jamais la nuit rouge).
const THEMES = [['light', 'Clair'], ['dark', 'Sombre'], ['auto', 'Auto'], ['night', 'Nuit rouge']];
// [clé, nom, teinte] : l'accent de chaque couleur (style.css, --acc). Les clés d'avant restent (desert est devenu l'or,
// graphite l'argent) pour garder le choix déjà fait.
const COULEURS = [['desert', 'Or', '#f4b621'], ['orange', 'Orange', '#ff8d2d'], ['corail', 'Corail', '#ff706f'], ['violet', 'Violet', '#b28fff'], ['montagne', 'Bleu', '#53a5ff'],
  ['ocean', 'Turquoise', '#3ac5c5'], ['foret', 'Vert', '#47d091'], ['graphite', 'Argent', '#c9ced6'], ['jaune', 'Jaune', '#fee156'], ['citron', 'Citron', '#c7e045'],
  ['menthe', 'Menthe', '#83e0c2'], ['ciel', 'Ciel', '#80c5ff'], ['indigo', 'Indigo', '#8e9eff'], ['rose', 'Rose', '#fe92c1'], ['cuivre', 'Cuivre', '#da8d58'],
  ['sable', 'Sable', '#dccaa6'], ['ardoise', 'Ardoise', '#92a5ba']];
// Gris des barres, des cartes et, en sombre, de la page (style.css, --f1 à --f9).
const FONDS = [['actuel', 'Actuel', '#2b2e33'], ['neutre', 'Neutre', '#2e2e2e'], ['ardoise', 'Ardoise', '#222f3d'], ['chaud', 'Chaud', '#322d28'], ['olive', 'Olive', '#2c3026']];
const fondChoisi = () => { const f = store.get('fond', null); return FONDS.some(x => x[0] === f) ? f : 'actuel'; };
const LISIBS = [['normale', 'Normale'], ['soleil', 'Plein soleil'], ['lisible', 'Grande']];
// Carte Apparence, dans Réglages seulement ; themeWire la rend active.
const POLICES = [['', 'Très lisible'], ['system', 'Police système']];
function themeCard() {
  const th = store.get('theme', null) || 'auto', c = store.get('couleur', null) || 'desert', l = store.get('lisib', null) || 'normale';
  const seg = (nom, L, on, d) => `<div class="ap-l"><span>${t(nom)}</span></div>${uiSeg(t(nom), L.map(([k, n]) => [k, t(n)]), on, d)}`;
  const ronds = (nom, L, on, d) => `<div class="ap-l"><span>${t(nom)}</span><b data-nom="${d}">${t((L.find(x => x[0] === on) || L[0])[1])}</b></div>
    <div class="ronds" role="group" aria-label="${t(nom)}">${L.map(([k, n, x]) => `<button class="rond${on === k ? ' on' : ''}" data-${d}="${k}" aria-label="${t(n)}" aria-pressed="${on === k}"><i style="background:${x}"></i></button>`).join('')}</div>`;
  return `<div class="appar">${seg('Thème', THEMES, th, 'th')}${ronds('Couleur', COULEURS, c, 'co')}${ronds('Fond', FONDS, fondChoisi(), 'gr')}
    ${seg('Lisibilité', LISIBS, l, 'li')}${seg('Police§écriture', POLICES, store.get('font', '') || '', 'fo')}</div>`;
}
function themeWire(root) {
  const groupe = (attr, set) => root.querySelectorAll(`[data-${attr}]`).forEach(b => b.onclick = () => {
    set(b.dataset[attr]);
    root.querySelectorAll(`[data-${attr}]`).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    const nom = root.querySelector(`[data-nom="${attr}"]`);
    if (nom) nom.textContent = b.getAttribute('aria-label');
  });
  groupe('th', setTheme);
  groupe('co', k => { if (k === 'desert') localStorage.removeItem('couleur'); else store.set('couleur', k); applyTheme(); });
  groupe('gr', k => { if (k === 'actuel') localStorage.removeItem('fond'); else store.set('fond', k); applyTheme(); });
  groupe('li', k => { if (k === 'normale') localStorage.removeItem('lisib'); else store.set('lisib', k); applyTheme(); });
  groupe('fo', setFont);
}
// Police (lot 7, D8 ; 2.0.5 : version Next, plus fine) : Atkinson Hyperlegible Next livrée avec l'app, ou celle du téléphone.
function setFont(k) {
  if (k === 'system') { store.set('font', 'system'); document.documentElement.dataset.font = 'system'; }
  else { localStorage.removeItem('font'); delete document.documentElement.dataset.font; }
}
function setTheme(k) {
  if (k === 'auto') localStorage.removeItem('theme'); else store.set('theme', k);
  applyTheme();
}
darkQuery.addEventListener('change', applyTheme);
applyTheme();
// Migration des données de la 1.86 (refonte, lot 4), une seule fois : le tiroir n'existe plus.
if (store.get('migration', 0) < 4) {
  ['menuOpen', 'menuSub'].forEach(k => { try { localStorage.removeItem(k); } catch { } });
  store.set('migration', 4);
}
// Lot 5 : un utilisateur existant qui n'avait jamais choisi ses raccourcis garde ceux qu'il voyait.
if (store.get('migration', 0) < 5) {
  if (store.get('welcomed', false) && store.get('home', null) === null) store.set('home', ['#/manuel', '#/c/Encyclopedie', '#/boussole', '#/carte', '#/meteo', '#/outils']);
  store.set('migration', 5);
}
// Lot 6 (R2) : les deux catégories de médicaments n'en font plus qu'une ; l'état replié suit.
if (store.get('migration', 0) < 6) {
  const f = store.get('fold', {});
  ['med:Soins et médicaments', 'med:Médicaments courants'].forEach(k => { if (f[k]) { delete f[k]; f['med:Médicaments et soins'] = 1; } });
  store.set('fold', f);
  store.set('migration', 6);
}
document.querySelectorAll('.theme').forEach(b => b.addEventListener('click', toggleTheme));

// ---------- Favoris ----------
const favs = () => store.get('favs', []);
function toggleFav(id) {
  const f = favs();
  store.set('favs', f.includes(id) ? f.filter(x => x !== id) : [...f, id]);
}

// ---------- Recherche ----------
const INDEX = [...CHAPTERS.filter(([id]) => CONTENT[id]), ...MED_IDS.map(id => [id, TITLE[id]])].map(([id, title]) => {
  const text = MD.plain(CONTENT[id]);
  return { id, title, text, folded: fold(text), ftitle: fold(title), med: !!MED.art[id] };
});

// Recherche par début de mot : « eau » trouve « eau », « eaux », « l'eau », mais pas « peau » ni « bureau ».
// Les mots de la recherche (deux lettres au moins) doivent tous être présents.
const WORD_CH = 'a-z0-9œæ';
const queryWords = q => fold(q.trim()).split(/[^a-z0-9œæ]+/).filter(w => w.length >= 2);
function wordRe(w, whole) {
  return new RegExp(`(^|[^${WORD_CH}])(${w})${whole ? `[sx]?(?![${WORD_CH}])` : ''}`, 'g');
}
// Positions [début, longueur] des mots trouvés dans un texte replié.
function wordHits(folded, w) {
  return [...folded.matchAll(wordRe(w))].map(m => [m.index + m[1].length, m[2].length]);
}
// Synonymes de recherche (2.0) : « cabane » trouve le chapitre Abris, qui dit « abri » et « hutte ». Mots repliés.
const SEARCH_SYN = {
  cabane: ['abri', 'hutte', 'appentis'], hutte: ['cabane', 'abri'], abri: ['cabane', 'hutte', 'appentis'],
  tente: ['abri', 'bivouac'], bivouac: ['abri', 'campement'], corde: ['cordage', 'ficelle', 'paracorde'],
};
// Fiches de survie en anglais.
if (LANGUE === 'en') Object.assign(SEARCH_SYN, {
  hut: ['shelter', 'cabin', 'lean-to'], cabin: ['shelter', 'hut', 'lean-to'], shelter: ['hut', 'lean-to'], tent: ['shelter', 'bivouac'],
  rope: ['cord', 'cordage', 'paracord'], torch: ['flashlight'], flashlight: ['torch'],
});
// Un mot de la recherche devient un motif : ses synonymes, et « oe » ou « œ » indifféremment (noeud, nœud).
const searchPat = w => {
  const alts = [w, ...(SEARCH_SYN[w] || [])].map(x => x.replace(/oe|œ/g, '(?:oe|œ)').replace(/ae|æ/g, '(?:ae|æ)'));
  return alts.length > 1 ? `(?:${alts.join('|')})` : alts[0];
};
function search(q) {
  const words = queryWords(q).map(searchPat);
  if (!words.length) return [];
  const res = [], fq = fold(q.trim());
  for (const c of INDEX) {
    // Survie passe devant les encyclopédies (le mode d'emploi et les crédits non) ; une fiche dont le titre est la
    // recherche, ou contient tous ses mots, passe devant tout (2.52 : « Aspirine » arrivait après trois fiches de Survie).
    let score = c.med || c.id === 'Guide' || c.id === 'Credits' ? 0 : 1e6, count = 0, first = null, ok = true, allTitle = true;
    for (const w of words) {
      const hits = wordHits(c.folded, w), inTitle = wordRe(w).test(c.ftitle);
      if (!hits.length && !inTitle) { ok = false; break; }
      if (!inTitle) allTitle = false;
      const whole = (c.folded.match(wordRe(w, true)) || []).length;
      count += hits.length;
      score += (inTitle ? 1000 : 0) + (wordRe(w, true).test(c.ftitle) ? 1000 : 0) + whole * 3 + hits.length;
      if (first == null && hits.length) first = hits[0];
    }
    if (!ok) continue;
    if (c.ftitle === fq) score += 1e7; else if (allTitle) score += 2e6;
    let snippet = '';
    if (first) {
      // Positions ramenées au texte d'origine (un caractère replié peut changer de longueur).
      // On ne replie que le passage autour de la position trouvée, pour rester rapide.
      const from = Math.max(0, first[0] - 200), part = c.text.slice(from, first[0] + 300);
      const fm = foldMap(part), o = fm.orig;
      const h = wordHits(fm.folded, words.find(w => wordHits(fm.folded, w).length) || words[0])[0];
      if (h) {
        const s = fm.map[h[0]], e = fm.map[h[0] + h[1] - 1] + 1;
        const a = Math.max(0, s - 60), b = Math.min(o.length, e + 90);
        snippet = (a || from ? '…' : '') + escapeHtml(o.slice(a, s).join('')) + '<mark>' +
          escapeHtml(o.slice(s, e).join('')) + '</mark>' +
          escapeHtml(o.slice(e, b).join('')) + (b < o.length || from + part.length < c.text.length ? '…' : '');
      }
    }
    res.push({ ...c, count, snippet, score });
  }
  return res.sort((x, y) => y.score - x.score);
}
// Outils, pages et lieux de la carte, retrouvés par leur nom ou leurs mots-clés.
const TOOL_WORDS = {
  '#/boussole': 'nord cap direction orientation coordonnées gps altitude position',
  '#/vitesse': 'vitesse compteur km/h kilomètres heure distance moyenne maximum voiture vélo',
  '#/meteo': 'temps prévisions pluie vent baromètre pression température',
  '#/trajet': 'itinéraire route prévisions pluie',
  '#/soleil': 'soleil et lune lever coucher zénith jour nuit phase crépuscule',
  '#/ciel': 'ciel carte étoiles constellations planètes étoile polaire nuit caméra appareil photo réalité augmentée soleil lune trajectoire azimut hauteur',
  '#/lampe': 'torche flash lumière éclairer sos signal',
  '#/sifflet': 'son alerte sos signal détresse',
  '#/foudre': 'orage éclair tonnerre distance',
  '#/eau': 'potable bouillir ébullition minuteur purifier',
  '#/niveau': 'pente inclinaison horizontal',
  '#/podometre': 'pas marche compteur distance',
  '#/sonometre': 'bruit décibels son micro audition veille alarme surveillance campement nuit',
  '#/luxmetre': 'lumière luminosité éclairement panneau solaire',
  '#/carburants': 'essence gazole prix station service',
  '#/antennes': 'réseau mobile signal 4g 5g opérateur téléphone',
  '#/satellites': 'gps galileo glonass beidou',
  '#/notes': 'texte écrire',
  '#/taches': 'liste faire todo',
  '#/stock': 'réserve provisions nourriture aliments courses péremption dlc ddm date limite code-barres conserves rotation',
  '#/calendrier': 'agenda rendez-vous événement rappel date',
  '#/conversion': 'unités monnaie devise change euro dollar mesure',
  '#/calculatrice': 'calcul compter',
  '#/trace': 'randonnée rando parcours enregistrer gpx dénivelé',
  '#/aller': 'destination guidage direction retour',
  '#/points': 'lieux coordonnées adresse position enregistrer',
  '#/radio': 'fm fréquence ici france bleu information',
  '#/morse': 'sos code signal',
  '#/traduction': 'traduire langue anglais traducteur',
  '#/dictionnaire': 'dictionnaire mot definition terme medical vocabulaire anglais espagnol allemand italien',
  '#/documents': 'fichiers dossier pdf word papiers',
  '#/medicaments': 'medicament molecule substance generique notice pharmacie boite',
  '#/lsf': 'sourd alphabet dactylologie signes',
  '#/pims': 'pims pfms plan familial mise en sûreté sécurité crise urgence famille rendez-vous évacuation abri',
  '#/kit': 'kit urgence sac évacuation trousse provisions eau piles péremption',
  '#/applis': 'comaps f-droid installer croix-rouge',
  '#/risques': 'seveso usine industrie icpe nucléaire centrale inondation séisme radon argile pollution géorisques danger',
  '#/ressources': 'rivière lac étang source forêt bois château eau gare gendarmerie marché ferme pont centrale rupture',
  '#/observatoire': 'électricité ecowatt coupure gaz carburant pénurie sécheresse restriction crue vigilance météo rappel alimentation',
  '#/carte': 'comaps plan lieux autour',
  '#/map': 'plan ign relief dénivelé courbes niveau altitude hors ligne',
  '#/actualiser': 'tout actualiser mise à jour application version nouvelle internet connexion télécharger gps',
  '#/sauvegarde': 'sauvegarder exporter importer restaurer données nouveau téléphone réinstaller copie',
  '#/urgence': 'sos secours appeler 112 15 18 17 114 samu pompiers police gendarmerie position défibrillateur fiche médicale',
  '#/partager': 'qr code envoyer bluetooth',
  '#/c/Guide': 'aide mode emploi utilisation',
  '#/technomade': 'technomade avis retour bug problème contact crédits',
  'Station-service': 'essence carburant gazole diesel',
  'École': 'école primaire maternelle élémentaire scolaire enfants', 'Collège': 'collège scolaire', 'Lycée': 'lycée scolaire',
  'Autre établissement scolaire': 'école scolaire établissement', 'Enseignement supérieur': 'université faculté fac IUT BTS école supérieure',
  'Supermarché': 'courses magasin nourriture',
  'Boulangerie': 'pain nourriture',
  'Hôpital': 'urgences santé',
  'Médecin': 'docteur santé',
  'Défibrillateur': 'dae cardiaque',
  'Eau potable': 'fontaine boire',
  'Refuge': 'abri',
  'Toilettes': 'wc',
};
// En anglais, mots-clés anglais ajoutés aux français.
if (LANGUE === 'en') Object.entries({
  '#/boussole': 'compass north heading direction coordinates altitude position', '#/vitesse': 'speed speedometer km/h distance average car bike',
  '#/meteo': 'weather forecast rain wind barometer pressure temperature', '#/trajet': 'route journey trip forecast rain', '#/soleil': 'sun moon sunrise sunset day night phase twilight',
  '#/ciel': 'sky map stars constellations planets night', '#/lampe': 'torch flashlight light sos signal', '#/sifflet': 'whistle sound sos distress signal',
  '#/foudre': 'storm lightning thunder distance', '#/eau': 'water drinkable boil timer purify', '#/niveau': 'level slope tilt', '#/podometre': 'steps walking pedometer distance',
  '#/sonometre': 'noise decibels sound microphone alarm watch', '#/luxmetre': 'light brightness solar panel', '#/carburants': 'petrol fuel diesel price station', '#/antennes': 'mobile network signal operator phone',
  '#/notes': 'text write', '#/taches': 'list to do todo', '#/stock': 'supplies food expiry best before use by barcode tins', '#/calendrier': 'calendar appointment event reminder date',
  '#/conversion': 'units currency exchange euro dollar', '#/calculatrice': 'calculate', '#/trace': 'hike route record gpx', '#/aller': 'destination guidance return', '#/points': 'places coordinates address save',
  '#/radio': 'fm frequency news', '#/morse': 'code signal', '#/traduction': 'translate language english french', '#/dictionnaire': 'word definition medical vocabulary', '#/documents': 'files folder papers',
  '#/medicaments': 'medicine drug generic leaflet pharmacy', '#/lsf': 'deaf sign language alphabet', '#/pims': 'family plan safety crisis meeting evacuation shelter', '#/kit': 'emergency bag evacuation supplies batteries expiry',
  '#/applis': 'apps install', '#/risques': 'factory industry nuclear flood earthquake radon pollution danger', '#/ressources': 'river lake pond spring forest wood water station police market farm bridge',
  '#/observatoire': 'electricity power cut gas fuel shortage drought flood recall', '#/carte': 'map places around', '#/map': 'map contour altitude offline', '#/actualiser': 'update version download',
  '#/sauvegarde': 'backup export import restore data new phone', '#/urgence': 'emergency sos help call 112 ambulance fire police position defibrillator medical', '#/partager': 'share send', '#/c/Guide': 'help manual guide',
  '#/technomade': 'about feedback bug contact credits', 'Station-service': 'petrol fuel', 'Supermarché': 'shop food', 'Boulangerie': 'bread bakery food', 'Hôpital': 'emergency health', 'Médecin': 'doctor health',
  'Défibrillateur': 'aed cardiac', 'Eau potable': 'fountain drink', 'Refuge': 'shelter hut', 'Toilettes': 'toilet',
}).forEach(([h, mots]) => { TOOL_WORDS[h] = `${TOOL_WORDS[h] || ''} ${mots}`; });
function toolEntries() {
  return [
    ...TOOL_ALL.filter(toolVu).map(([h, k, l]) => [h, k, l, TOOL_WORDS[h]]),
    ...TOOL_LIST.filter(toolVu).filter(([h, , l]) => !TOOL_ALL.some(x => x[2] === l) && h !== '#/carte').map(([h, k, l]) => [h, k, l, TOOL_WORDS[h] || '']),
    ['#/carte', 'pin', 'Lieux', TOOL_WORDS['#/carte']], ['#/actualiser?go=1', 'backup', 'Synchronisation', TOOL_WORDS['#/actualiser']],
    ['#/sauvegarde', 'backup', 'Sauvegarde', TOOL_WORDS['#/sauvegarde']],
    // Rangés dans la Bibliothèque, toujours trouvés par la recherche.
    ['#/dictionnaire', 'book', 'Dictionnaire', TOOL_WORDS['#/dictionnaire']], ['#/medicaments', 'pill', 'Médicaments', TOOL_WORDS['#/medicaments']],
    ['#/urgence', 'risk', 'Urgence', TOOL_WORDS['#/urgence']], ['#/partager', 'apps', 'Partager l\x27application', TOOL_WORDS['#/partager']],
    ['#/c/Guide', 'book', 'Mode d’emploi', TOOL_WORDS['#/c/Guide']], ['#/technomade', 'info', 'À propos', TOOL_WORDS['#/technomade']],
    ...MAP_CATS.map(([l]) => [`#/carte?c=${encodeURIComponent(l)}`, LIEU_T[l] || 'pin', l, TOOL_WORDS[l]]),
    ...RES_LIST.map(([l]) => [`#/ressources?c=${encodeURIComponent(l)}`, LIEU_T[l] || 'leaf', l, '']),
  ];
}
function searchTools(q) {
  const words = queryWords(q);
  if (!words.length) return [];
  return toolEntries().map(([h, k, l, kw]) => {
    // En anglais, le nom affiché passe d'abord ; le nom français et les mots-clés français trouvent toujours.
    const fl = fold(t(l)), fk = fold(`${kw || ''} ${l}`);
    let score = 0;
    for (const w of words) {
      if (wordRe(w).test(fl)) score += wordRe(w, true).test(fl) ? 3 : 2;
      else if (wordRe(w).test(fk)) score += 1;
      else return null;
    }
    return { h, k, l, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 8);
}

// ---------- Liens entre le manuel et l'encyclopédie ----------
// Chaque article a ses mots clés ; un mot entier (pluriel en s/x accepté) mène à l'article.
const TERMS = new Map();
for (const id of MED_IDS) for (const k of MED.art[id].k) TERMS.set(fold(k).replace(/’/g, "'"), id);
const TERM_RE = TERMS.size ? new RegExp('(?<![\\p{L}\\p{N}])(' +
  [...TERMS.keys()].sort((a, b) => b.length - a.length).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') +
  ')(?:s|x)?(?![\\p{L}\\p{N}])', 'gu') : null;
const motsAutreLangue = id => LANGUE === 'en' && !pageEnAnglais('/c/' + id);
// Expressions où le mot n'a pas le sens de l'article (« brûlures aux yeux »).
const EXCL = Object.fromEntries(MED_IDS.map(id => [id, (MED.art[id].x || []).map(x => fold(x).replace(/’/g, "'"))]));
const excluded = (folded, m, id) => EXCL[id].some(x => {
  const p = folded.indexOf(x, Math.max(0, m.index - x.length));
  return p !== -1 && p <= m.index && p + x.length >= m.index + m[0].length;
});

// Première apparition de chaque article dans chaque partie (titre de niveau 1 à 3).
// Les mots clés sont dans la langue choisie : rien dans une page restée en français.
function linkify(root, self) {
  if (!TERM_RE || motsAutreLangue(self)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: n => n.nodeType === 1 && n.matches('a, h1, h2, h3, h4, h5, h6, label, code, .med-foot')
      ? (/^H[1-3]$/.test(n.tagName) ? NodeFilter.FILTER_SKIP : NodeFilter.FILTER_REJECT)
      : NodeFilter.FILTER_ACCEPT,
  });
  // FILTER_SKIP ne rend pas le titre lui-même : on le repère par sa position dans le document.
  const heads = [...root.querySelectorAll('h1, h2, h3')];
  const texts = [];
  for (let n; (n = walker.nextNode());) if (n.nodeType === 3 && !n.parentElement.closest('h1, h2, h3')) texts.push(n);
  const used = new Set();
  let h = 0;
  for (const n of texts) {
    while (h < heads.length && heads[h].compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) { used.clear(); h++; }
    const { orig, folded, map } = foldMap(n.data);
    const hits = [];
    for (const m of folded.matchAll(TERM_RE)) {
      const id = TERMS.get(m[1]);
      if (id === self || used.has(id) || excluded(folded, m, id)) continue;
      used.add(id);
      hits.push([map[m.index], map[m.index + m[0].length - 1] + 1, id]);
    }
    if (!hits.length) continue;
    const frag = document.createDocumentFragment();
    let last = 0;
    for (const [a, b, id] of hits) {
      frag.append(orig.slice(last, a).join(''));
      const link = document.createElement('a');
      link.className = 'kw';
      link.href = '#/c/' + id;
      link.textContent = orig.slice(a, b).join('');
      frag.append(link);
      last = b;
    }
    frag.append(orig.slice(last).join(''));
    n.replaceWith(frag);
  }
}

// Parties du manuel qui citent chaque article, calculées une fois à la demande.
let backlinks = null;
function getBacklinks() {
  if (backlinks) return backlinks;
  backlinks = {};
  if (!TERM_RE) return backlinks;
  for (const [id] of CHAPTERS) {
    if (!CONTENT[id] || motsAutreLangue(id)) continue;
    let sec = '', buf = [];
    const flush = () => {
      const seen = new Set();
      const folded = fold(MD.plain(buf.join('\n'))).replace(/’/g, "'");
      for (const m of folded.matchAll(TERM_RE)) {
        const art = TERMS.get(m[1]);
        if (seen.has(art) || excluded(folded, m, art)) continue;
        seen.add(art);
        (backlinks[art] ||= []).push({ id, sec });
      }
      buf = [];
    };
    for (const line of CONTENT[id].split('\n')) {
      const hd = line.replace(/^\s{0,3}(>\s?)*/, '').match(/^#{1,3}\s+(.*?)\s*#*\s*$/);
      if (hd) { flush(); sec = MD.plain(hd[1]).trim(); } else buf.push(line);
    }
    flush();
  }
  return backlinks;
}

// ----- Dates locales -----
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const dayLabel = s => {
  const auj = ymd(new Date()), dem = ymd(new Date(Date.now() + DAY));
  return s === auj ? t('Aujourd\'hui') : s === dem ? t('Demain') : fromYmd(s).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
};
// Bouton de suppression en deux appuis (pas de boîte système dans la WebView).
function armDelete(b, label, done) {
  b.onclick = e => {
    e.preventDefault();
    if (!b.classList.contains('armed')) {
      b.classList.add('armed');
      const aria = b.getAttribute('aria-label');
      b.textContent = t('Confirmer');
      b.setAttribute('aria-label', t('Confirmer la suppression'));
      setTimeout(() => { if (b.isConnected) { b.classList.remove('armed'); b.innerHTML = label; if (aria) b.setAttribute('aria-label', aria); } }, 4000);
      return;
    }
    done();
  };
}

// ----- Stock : lecture des lots et rappels, sans le module stock.js -----
const STOCK_AVANT = 7;
const stockLots = () => store.get('stock', []);
const stockFmt = d => fromYmd(d).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
function stockReminders() {
  if (!toolVu(['#/stock'])) return [];
  const jours = {};
  stockLots().filter(l => l.dlc).forEach(l => (jours[l.dlc] = jours[l.dlc] || []).push(l.nom));
  return Object.entries(jours).map(([d, noms]) => ({
    id: 'stock-' + d, at: fromYmd(d).getTime() - STOCK_AVANT * DAY + 9 * 3600e3,
    title: t('Stock'), text: t('Avant le {date} : {noms}', { date: stockFmt(d), noms: noms.join(', ') }),
  }));
}

// ----- Tâches, événements et rappels : lus aussi hors du carnet (accueil, stock, plan familial, démarrage) -----
const todos = () => store.get('todos', []);
const events = () => store.get('events', []);
// Rappels programmés par ReminderReceiver (Android), qui garde la dernière liste reçue.
function syncReminders() {
  // Import à terminer : les rappels déjà programmés sont gardés.
  if (!window.Rappels || window.importAttente) return;
  const now = Date.now();
  const list = [...events().filter(e => e.time && e.rem !== '').map(e => {
    const [y, mo, d] = e.date.split('-').map(Number), [h, mi] = e.time.split(':').map(Number);
    const at = new Date(y, mo - 1, d, h, mi).getTime() - (+(e.rem ?? 0)) * 60000;
    return { id: e.id, at, title: e.title, text: t('{jour} à {heure}', { jour: dayLabel(e.date), heure: e.time }) };
  }), ...stockReminders()].filter(r => r.at > now);
  Rappels.set(JSON.stringify(list.concat(pfRappels(now))));
}
