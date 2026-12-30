// ----- Page Outils -----
// Tous les outils, onglets compris : recherche et mode d'emploi (bouton ?).
const TOOL_ALL = [
  ['#/boussole', 'compass', COMPASS], ['#/vitesse', 'speed', 'Vitesse'], ['#/meteo', 'meteo', 'Météo'], ['#/trajet', 'trajet', 'Météo du trajet'], ['#/soleil', 'sun', 'Éphéméride'], ['#/ciel', 'stars', 'Ciel'],
  ['#/lampe', 'torch', 'Lampe'], ['#/sifflet', 'whistle', 'Sifflet'], ['#/foudre', 'bolt', 'Foudre'],
  ['#/eau', 'drop', 'Ébullition'], ['#/niveau', 'level', 'Niveau à bulle'],
  ['#/podometre', 'steps', 'Podomètre'], ['#/antennes', 'signal', 'Antennes-relais'],
  ['#/sonometre', 'gauge', 'Sonomètre'], ['#/luxmetre', 'sun', 'Luxmètre'], ['#/carburants', 'fuel', 'Carburants'],
  ['#/satellites', 'satellite', 'Satellites'], ['#/notes', 'note', 'Notes'],
  ['#/taches', 'check', 'Tâches'], ['#/calendrier', 'calendar', 'Calendrier'], ['#/stock', 'stock', 'Stock'],
  ['#/conversion', 'convert', 'Conversion'], ['#/calculatrice', 'calc', 'Calculatrice'], ['#/trace', 'route', 'Trace'], ['#/aller', 'arrow', 'Guidage'], ['#/points', 'pin', 'Points'],
  ['#/radio', 'radio', 'Radio'], ['#/morse', 'morse', 'Morse'], ['#/lsf', 'hand', 'Langue des signes'], ['#/pims', 'shield', 'PFMS'], ['#/kit', 'bag', 'Kit d\'urgence'],
  ['#/applis', 'apps', 'Applications conseillées'], ['#/risques', 'risk', 'Risques'],
  ['#/observatoire', 'gauge', 'Veille nationale'],
];
// Outils à onglets : la tuile ouvre le premier onglet.
const TOOL_TABS = [
  // Morse (2.0.11) : outil à part, dans Communiquer.
  ['Signaux', ['#/lampe', '#/sifflet']],
  // Navigation (1.74) : points et traces dans un seul outil ; l'écran de guidage (#/aller, #/suivre) s'ouvre depuis l'un ou l'autre.
  ['Mes parcours', ['#/points', '#/trace']],
  // Calendrier (2.0.25) : outil à part, dans S'organiser.
  ['Carnet', ['#/notes', '#/taches']],
  ['Météo', ['#/meteo', '#/trajet', '#/soleil']],
  ['Satellites et antennes', ['#/satellites', '#/antennes']],
  ['Carburants', ['#/carburants', '#/carburants-prix', '#/carburants-fav']],
];
const TAB_SHORT = { '#/carburants': 'Le plus proche', '#/carburants-prix': 'Le moins cher', '#/carburants-fav': 'Favorites', '#/points': 'Mes points', '#/trace': 'Mes traces', '#/meteo': 'Prévisions', '#/trajet': 'Trajet', '#/soleil': 'Éphéméride', '#/antennes': 'Antennes-relais' };
// Outils en test : montrés seulement en pré-production (Systeme.preprod) et dans le navigateur, cachés dans la version
// publiée. Leurs données sont gardées.
const TOOL_BETA = [];
const preprod = () => { try { return !window.Systeme || !Systeme.preprod || Systeme.preprod(); } catch { return false; } };
// Numéro de version affiché, suivi de « (beta) » en pré-production.
const versionTxt = () => window.VERSION ? `${window.VERSION}${preprod() ? ' (beta)' : ''}` : '';
const toolVu = ([h]) => !TOOL_BETA.includes(h) || preprod();
// Outils de la page Outils et du menu, rangés par rubrique (même ordre que TOOL_CATS).
const TOOL_LIST = [
  ['#/map', 'map', 'Carte'], ['#/carte', 'pin', 'Lieux'], ['#/boussole', 'compass', COMPASS], ['#/vitesse', 'speed', 'Vitesse'], ['#/ciel', 'stars', 'Ciel'], ['#/points', 'route', 'Mes parcours'],
  ['#/satellites', 'satellite', 'Satellites et antennes'], ['#/risques', 'risk', 'Risques'], ['#/carburants', 'fuel', 'Carburants'],
  ['#/meteo', 'meteo', 'Météo'], ['#/foudre', 'bolt', 'Foudre'], ['#/observatoire', 'gauge', 'Veille nationale'],
  ['#/lampe', 'torch', 'Signaux'], ['#/radio', 'radio', 'Radio'], ['#/morse', 'morse', 'Morse'], ['#/lsf', 'hand', 'Langue des signes'], ['#/traduction', 'translate', 'Traduction'],
  ['#/calculatrice', 'calc', 'Calculatrice'], ['#/conversion', 'convert', 'Conversion'], ['#/eau', 'drop', 'Ébullition'], ['#/niveau', 'level', 'Niveau à bulle'], ['#/podometre', 'steps', 'Podomètre'], ['#/sonometre', 'gauge', 'Sonomètre'], ['#/luxmetre', 'sun', 'Luxmètre'],
  ['#/notes', 'note', 'Carnet'], ['#/calendrier', 'calendar', 'Calendrier'], ['#/pims', 'shield', 'PFMS'], ['#/kit', 'bag', 'Kit d\'urgence'], ['#/stock', 'stock', 'Stock'],
  ['#/documents', 'folder', 'Mes documents'],
];
// Rubriques nommées par ce qu'on veut faire.
const TOOL_CATS = [['Autour de moi', 9], ['Prévoir', 3], ['Communiquer', 5], ['Mesurer', 7], ['S\'organiser', 6]];
// [rubrique, outils] dans l'ordre de TOOL_LIST.
function toolCats() {
  let i = 0;
  return TOOL_CATS.map(([name, n]) => [name, TOOL_LIST.slice(i, i += n).filter(toolVu)]);
}
// Anciennes tuiles d'accueil des outils fusionnés : remplacées par l'outil regroupé.
const TOOL_MOVED = { '#/sifflet': '#/lampe', '#/aller': '#/points', '#/mesure': '#/points', '#/trace': '#/points', '#/taches': '#/notes',
  '#/trajet': '#/meteo', '#/soleil': '#/meteo', '#/antennes': '#/satellites', '#/veille': '#/sonometre', '#/ressources': '#/carte' };
// Barre d'onglets en tête de la page, pour un outil regroupé : [titre affiché, onglets, nom français de la page].
// renderPage compare ce dernier, traduit, au titre donné par la page.
function toolTabs(path) {
  const g = TOOL_TABS.find(([, tabs]) => tabs.includes(path));
  if (!g) return null;
  const label = Object.fromEntries(TOOL_ALL.map(([h, , l]) => [h, l]));
  return [t(g[0]), tabs(g[1].map(h => [h, t(TAB_SHORT[h] || label[h])]), path, t(g[0])), label[path]];
}

// ----- Réglages (refonte, lot 4 ; carte Apparence et rubrique Données en 2.59) : ce qui n'est pas un outil de terrain -----
function renderSettings() {
  const rows = [['#/actualiser', 'Synchronisation', 'history', t('Dernières mises à jour')], ['#/historique', 'Historique des notifications', 'bell'], ['#/accueil', 'Modifier l’accueil', 'edit'], ['#/tuiles', 'Tableau de bord', 'gauge'],
    ['#/applis', 'Applications conseillées', 'apps'], ['#/partager', 'Partager l’application', 'share'], ['#/c/Guide', 'Mode d’emploi', 'book'], ['#/technomade', 'À propos', 'info', window.VERSION ? t('Version {v}', { v: versionTxt() }) : '']];
  renderPage(t('Réglages'), `<div class="notes settings">
    <h2 class="set-h">${t('Apparence')}</h2>${themeCard()}
    <h2 class="set-h">${t('Langue')}</h2><div class="appar">${uiSeg(t('Langue'), LANGUES, LANGUE_CHOIX, 'la')}</div>${avisLigne()}
    <h2 class="set-h">${t('Données')}</h2><div class="plist">
      ${switchRow({ title: t('Synchroniser au démarrage'), sub: t('Avec Internet seulement'), ic: 'sync', href: '#/actualiser', on: syncAuto(), id: 'swsync' })}
      ${window.Cartes ? switchRow({ title: t('Wi-Fi seulement'), sub: t('Cartes et langues'), ic: 'down', info: 'wifiplus', on: wifiSeul(), id: 'swwifi' }) : ''}
      ${switchRow({ title: t('Sauvegarde automatique'), sub: backupSub(), ic: 'backup', href: '#/sauvegarde', on: backupOn(), id: 'swbak' })}
      ${switchRow({ title: t('Notifications'), sub: t('Vigilances et rappels'), ic: 'bell', href: '#/notifications', on: notifAny(), id: 'swnotif' })}</div>
    <div class="plist">${toutPeut() ? listRow({ title: t('Tout télécharger'), sub: toutResume(), href: '#/tout', ic: 'down' }) : ''}${rows.map(([h, l, ic, sub]) => listRow({ title: t(l), sub, href: h, ic })).join('')}</div></div>`);
  themeWire($('#content'));
  document.querySelectorAll('[data-la]').forEach(b => b.onclick = () => setLangue(b.dataset.la));
  $('#swsync').onclick = e => {
    const v = !syncAuto();
    if (v) localStorage.removeItem('syncAuto'); else store.set('syncAuto', false);
    switchSet(e.currentTarget, v);
  };
  if ($('#swwifi')) {
    $('#swwifi').onclick = () => wifiRegle(() => { const b = $('#swwifi'); if (b) switchSet(b, wifiSeul()); });
    $('#wifiplus').onclick = () => wifiInfo(null, true);
  }
  backupWire($('#swbak'), () => { const b = $('#swbak'); if (b) { switchSet(b, backupOn()); const s = b.closest('.sw-row').querySelector('small'); if (s) s.textContent = backupSub(); } });
  $('#swnotif').onclick = () => {
    const maj = () => { const b = $('#swnotif'); if (b) switchSet(b, notifAny()); };
    if (!notifAny()) { notifAll(true); maj(); return; }
    uiConfirm(t('Couper toutes les notifications ?'), t('Les alertes de pluie, d’orage, de neige, de verglas et de rafales, la Veille nationale et les rappels ne s’afficheront plus.'), t('Couper'), () => { notifAll(false); maj(); });
  };
}
// Retour de la fenêtre d'autorisation d'Android : l'interrupteur dit ce qui est vraiment permis.
addEventListener('focus', () => { const b = $('#swnotif'); if (b) switchSet(b, notifAny()); });
// ----- Annonces d'Offline (2.0.42) : fichier public lu par Annonces.java (toutes les 15 minutes et à l'ouverture) -----
function annoncesListe() { try { return window.Annonces ? JSON.parse(Annonces.liste()) : store.get('annoncesTest', []); } catch { return []; } }
const annoncesNonLues = () => annoncesListe().filter(a => !a.lue);
function renderAnnonces() {
  const l = annoncesListe(), id = new URLSearchParams(location.hash.split('?')[1] || '').get('id');
  renderPage(t('Annonces'), `<div class="notes">${l.length ? l.map(a => `<div class="ann-p${a.id === id ? ' on' : ''}"${a.id === id ? ' id="ann-on"' : ''}>
    <h2>${escapeHtml(a.titre || 'Offline')}</h2><p>${escapeHtml(a.texte || '').replace(/\n/g, '<br>')}</p>
    ${a.lien && /^#\//.test(a.lien) ? `<div class="actions"><a class="btn solid" href="${escapeHtml(a.lien)}">${t('Ouvrir')}</a></div>` : ''}</div>`).join('') : `<p class="empty">${t('Aucune annonce')}</p>`}</div>`);
  const on = $('#ann-on');
  if (on) on.scrollIntoView({ block: 'start' }); else scrollTo(0, 0);
  l.filter(a => !a.lue).forEach(a => { if (window.Annonces) Annonces.lue(a.id); });
}
window.onAnnonces = () => {
  const p = location.hash.replace(/^#/, '').split('?')[0];
  if (p === '' || p === '/') renderHome(); else if (p === '/annonces') renderAnnonces();
};

// ----- Historique des notifications (2.0.42) : gardé par Historique.java, 200 au plus, la plus récente en premier -----
const HIST_TYPES = { telecharger: t('Tout télécharger'), maj_dispo: t('Nouvelle version'), annonces: t('Annonce'), veille: t('Veille nationale'), meteo: t('Météo'), rappels: t('Rappel'), suivi: t('Suivi de trace'), maj: t('Mise à jour') };
const HIST_IC = { telecharger: 'down', maj_dispo: 'down', annonces: 'bell', veille: 'gauge', meteo: 'meteo', rappels: 'calendar', suivi: 'route', maj: 'ok' };
function histListe() { try { return window.Historique ? JSON.parse(Historique.liste()) : store.get('histTest', []); } catch { return []; } }
function renderHistorique() {
  const l = histListe(), jour = at => new Date(at).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
  let html = '', cur = '';
  l.forEach((x, i) => {
    const j = jour(x.at);
    if (j !== cur) { html += `${cur ? '</div>' : ''}<h2 class="wx-h">${j.charAt(0).toUpperCase() + j.slice(1)}</h2><div class="plist">`; cur = j; }
    const titre = x.type === 'annonces' || x.type === 'rappels' ? x.titre : HIST_TYPES[x.type] || x.titre;
    html += `<${x.hash ? `a href="${escapeHtml(x.hash)}"` : 'div'} class="prow">${pic(HIST_IC[x.type] || 'bell')}<span><b>${escapeHtml(titre || 'Offline')}</b><small>${escapeHtml(x.texte || '')}</small></span>
      <span class="pd"><small>${fmtTime(new Date(x.at))}</small></span></${x.hash ? 'a' : 'div'}>`;
  });
  renderPage(t('Historique des notifications'), `<div class="notes">${l.length ? html + '</div>' : `<p class="empty">${t('Aucune notification')}</p>`}</div>`);
}

// ----- Notifications (2.0.6) : un interrupteur par thème, lu par les tâches de fond d'Android (Notifs.java) -----
// Sans le pont (navigateur, essais), les choix restent dans la page.
const NOTIF_GROUPS = [
  ['Offline', [['annonces', 'Annonces'], ['telecharger', 'Vigilance : cartes manquantes']]],
  ['Veille nationale', [['veille', 'Changement de niveau']]],
  ['Météo', [['meteo_pluie', 'Pluie dans les 3 heures'], ['meteo_fin', 'Fin de la pluie'], ['meteo_danger', 'Orage, neige, verglas, rafales']]],
  ['Carnet', [['rappels', 'Rappels du calendrier']]],
  ['Suivi de trace', [['suivi', 'Hors de la trace']]],
  ['Application', [...(FDROID ? [] : [['maj_dispo', 'Nouvelle version disponible']]), ['maj', 'Mise à jour installée']]],
];
function notifState() {
  try { if (window.Notifs) return JSON.parse(Notifs.get()); } catch { }
  return { permis: true, ...store.get('notifs', {}) };
}
function notifSet(k, v) { if (window.Notifs) Notifs.set(k, v); else store.set('notifs', { ...store.get('notifs', {}), [k]: v }); }
// Interrupteur général (Réglages, 2.59) : activé dès qu'un thème l'est et qu'Android l'autorise. Couper garde le choix de
// chaque thème (notifsAvant) ; réactiver le remet.
const NOTIF_KEYS = NOTIF_GROUPS.flatMap(([, items]) => items.map(([k]) => k));
const notifAny = () => { const st = notifState(); return !!st.permis && NOTIF_KEYS.some(k => st[k] !== false); };
function notifAll(on) {
  const st = notifState(), cur = NOTIF_KEYS.filter(k => st[k] !== false);
  if (!on) {
    store.set('notifsAvant', cur);
    cur.forEach(k => notifSet(k, false));
    return;
  }
  // Thèmes déjà choisis mais Android n'autorise pas encore : une seule demande suffit.
  if (cur.length) return notifSet(cur[0], true);
  const avant = store.get('notifsAvant', null) || [], L = NOTIF_KEYS.filter(k => avant.includes(k));
  (L.length ? L : NOTIF_KEYS).forEach(k => notifSet(k, true));
  localStorage.removeItem('notifsAvant');
}
function renderNotifs() {
  const st = notifState(), on = k => st[k] !== false;
  renderPage(t('Notifications'), `<div class="notes">${st.permis ? '' : `<p class="wx-err">${t('Notifications bloquées par Android')}</p>`}
    <div class="plist">${listRow({ title: t('Historique'), href: '#/historique', ic: 'history' })}</div>
    ${NOTIF_GROUPS.map(([g, items]) => `<h2 class="wx-h">${t(g)}</h2><div class="plist">${items.map(([k, l]) => toggle(t(l), on(k), 'n_' + k)).join('')}</div>`).join('')}</div>`);
  document.querySelectorAll('.switch').forEach(b => b.onclick = () => {
    const k = b.id.slice(2), v = b.getAttribute('aria-checked') !== 'true';
    b.classList.toggle('on', v); b.setAttribute('aria-checked', String(v));
    notifSet(k, v);
  });
}
// ----- Bibliothèque (refonte, lot 4 ; enrichie au lot 6) -----
// Recherche limitée aux contenus, avec un filtre par encyclopédie (lot 6) ; ?q= et ?f= gardent la recherche au retour.
const LIB_FILTERS = [['', 'Tout'], ['survie', MANUAL], ['sante', ENCYCLO_TITLE], ['auto', AUTO_TITLE]];
const libKeep = (f, r) => !f || (f === 'survie' ? !r.med : f === 'sante' ? r.med && !encOf(r.id) : r.med && encOf(r.id) === 'auto');
function renderLibrary() {
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  let flt = LIB_FILTERS.some(([k]) => k === params.get('f')) ? params.get('f') : '';
  const f = favs().filter(id => TITLE[id]);
  const books = [['#/manuel', MANUAL, 'Abri, eau, feu, orientation, soins', 'tent'],
    ...(MED_IDS.length ? [[`#/c/${ENCYCLO}`, ENCYCLO_TITLE, 'Urgences, maladies, médicaments', 'med']] : []),
    ...(AUTO_IDS.length ? [[`#/c/${AUTO}`, AUTO_TITLE, 'Plantes, champignons, potager, conservation', 'leaf']] : []), ['#/dictionnaire', 'Dictionnaire', 'Médical, français, langues étrangères', 'translate'], ['#/medicaments', 'Médicaments', 'Base publique des médicaments, par nom ou substance', 'pill'], ['#/c/Guide', 'Mode d’emploi', 'Tous les outils d’Offline', 'help']];
  renderPage(t('Bibliothèque'), `<div class="search">${uiSearch(`id="lq" placeholder="${t('Rechercher')}" aria-label="${t('Rechercher dans la Bibliothèque')}" spellcheck="false"`)}</div>
    ${chipGroup(t('Encyclopédie'), LIB_FILTERS.map(([k, l]) => chip(t(l), { on: k === flt, data: { lf: k } })), 'chips lib-f')}
    <div id="lres" hidden></div>
    <div id="lbody" class="notes"><div class="plist">${books.map(([h, l, sub, ic]) => listRow({ title: t(l), sub: t(sub), href: h, ic })).join('')}</div>
    <h2 class="wx-h">${t('Favoris')}</h2>${f.length ? `<div class="plist">${f.map(id => listRow({ title: TITLE[id], href: `#/c/${id}`, ic: 'star-on' })).join('')}</div>`
      : empty(t('Aucun favori. Menu ⋮ d’une fiche, puis Ajouter aux favoris.'))}</div>`);
  const input = $('#lq');
  const draw = () => {
    const q = input.value, on = !!q.trim();
    const results = on ? search(q).filter(r => libKeep(flt, r)) : [];
    $('#lbody').hidden = on;
    $('#lres').hidden = !on;
    // Recherche partout (2.52) : avec « Tout », médicaments, dictionnaires et documents sous les fiches, comme à l'accueil.
    const extra = on && !flt ? rechercheExtraHtml(q, () => { if (input.isConnected && input.value === q) draw(); }) : '';
    $('#lres').innerHTML = on ? (extra && !results.length ? '' : resultsHtml(q, results)) + extra : '';
    rechercheExtraClic($('#lres'));
    sayResults(q, results.length + (extra ? 1 : 0));
    const p = new URLSearchParams();
    if (on) p.set('q', q);
    if (flt) p.set('f', flt);
    history.replaceState(history.state, '', '#/bibliotheque' + (p.toString() ? '?' + p : ''));
  };
  input.value = params.get('q') || '';
  input.addEventListener('input', draw);
  document.querySelectorAll('#content [data-lf]').forEach(c => c.onclick = () => {
    flt = c.dataset.lf;
    document.querySelectorAll('#content [data-lf]').forEach(x => x.classList.toggle('on', x === c));
    draw();
  });
  if (input.value) draw();
}
function renderTools() {
  renderPage(t('Outils'), toolCats().map(([name, list]) => `<h2 class="wx-h">${t(name)}</h2><div class="tiles tools-grid">` + list.map(([h, k, l]) =>
    `<a class="tile" href="${h}">${icon(k)}<span>${t(l)}</span></a>`).join('') + '</div>').join(''));
}
// Titre de la partie du mode d'emploi (content/fr/Guide.md) pour chaque page d'outil.
const HELP = {
  ...Object.fromEntries(TOOL_ALL.map(([h, , l]) => [h.slice(1), l])),
  '/carte': 'Lieux', '/map-dl': 'Carte', '/tout': 'Tout télécharger', '/actualiser': 'Synchronisation', '/notifications': 'Notifications', '/annonces': 'Annonces', '/historique': 'Historique des notifications', '/partager': 'Partager l\x27application', '/sauvegarde': 'Sauvegarde', '/urgence': 'Urgence',
  '/trajet': 'Météo du trajet', '/note': 'Notes', '/suivre': 'Suivre la trace', '/carburants-prix': 'Carburants', '/carburants-fav': 'Carburants', '/aller': 'Guidage', '/tuiles': 'Tableau de bord', '/technomade': 'À propos',
};
// Page écrite dans un module qui ne s'est pas chargé : un message, et le reste d'Offline fonctionne.
const pageAbsente = (plus = '') => renderPage(t('Page indisponible'), `<div class="notes">${empty(t('Cette page n’a pas pu se charger. Fermez Offline, puis rouvrez-le.') + plus)}</div>`);
// Carnet et stock : jamais une liste vide, qui ferait croire à une perte.
const carnetAbsent = () => pageAbsente(' ' + t('Vos notes, vos tâches et votre calendrier restent enregistrés sur ce téléphone.'));
const meteoAbsente = () => pageAbsente(' ' + t('Vos villes et les dernières prévisions restent enregistrées sur ce téléphone.'));
const pasAbsents = () => pageAbsente(' ' + t('Vos pas et vos sessions restent enregistrés sur ce téléphone.'));
const sauvegardeAbsente = () => pageAbsente(' ' + t('Vos données restent enregistrées sur ce téléphone.'));
// Risques et Veille nationale : une page absente ne doit jamais faire croire que tout va bien.
const risquesAbsents = () => pageAbsente(' ' + t('Cela ne veut pas dire qu’il n’y a ni risque ni alerte.'));
const tracesAbsentes = () => pageAbsente(' ' + t('Vos traces et vos points restent enregistrés sur ce téléphone.'));
const cartesAbsentes = () => pageAbsente(' ' + t('Vos cartes restent enregistrées sur ce téléphone.'));
const stockAbsent = () => pageAbsente(' ' + t('Votre stock reste enregistré sur ce téléphone.'));
if (!window.renderTuiles) delete MORE['/tuiles'];
if (!window.renderStock) delete MORE['/stock']; // menu ⋮ : ses actions sont dans le module
const TOOLS = {
  '/outils': renderTools, '/reglages': renderSettings, '/bibliotheque': renderLibrary, '/map': renderFullMap, '/map-dl': window.renderCarteDl || cartesAbsentes, '/tout': window.renderTout || pageAbsente, '/lampe': renderTorch, '/sifflet': renderWhistle,
  '/soleil': renderSun, '/ciel': window.renderSky || pageAbsente, '/foudre': renderLightning, '/eau': renderBoil,
  '/niveau': window.renderLevel || pageAbsente, '/podometre': window.renderPedometer || pasAbsents, '/antennes': window.renderCells || pageAbsente,
  '/accueil': renderHomeEdit, '/satellites': window.renderSats || pageAbsente, '/notes': window.renderNotes || carnetAbsent, '/note': window.renderNote || carnetAbsent,
  '/notifications': renderNotifs, '/annonces': renderAnnonces, '/historique': renderHistorique, '/taches': window.renderTodos || carnetAbsent, '/calendrier': window.renderCalendar || carnetAbsent, '/stock': window.renderStock || stockAbsent, '/conversion': window.renderConvert || pageAbsente, '/radio': window.renderRadio || pageAbsente, '/actualiser': window.renderRefresh || pageAbsente, '/maj': () => location.replace('#/actualiser'), '/trajet': window.renderRoute || meteoAbsente, '/calculatrice': window.renderCalc || pageAbsente, '/partager': window.renderShare || pageAbsente, '/sauvegarde': window.renderBackup || sauvegardeAbsente, '/urgence': renderUrgence, '/sonometre': window.renderSound || pageAbsente, '/luxmetre': window.renderLux || pageAbsente, '/carburants': window.renderFuel ? () => renderFuel('near') : pageAbsente, '/carburants-prix': window.renderFuel ? () => renderFuel('prix') : pageAbsente, '/carburants-fav': window.renderFuel ? () => renderFuel('fav') : pageAbsente, '/trace': window.renderTrace || tracesAbsentes, '/aller': window.renderGoto || tracesAbsentes, '/suivre': window.renderFollow || tracesAbsentes, '/points': window.renderPoints || tracesAbsentes, '/morse': window.renderMorse || pageAbsente, '/traduction': window.renderTraduction || pageAbsente, '/dictionnaire': renderDictionnaire, '/lsf': window.renderLsf || pageAbsente, '/pims': renderPims, '/kit': renderKit, '/risques': window.renderRisques || risquesAbsents, '/ressources': window.renderResources || pageAbsente, '/observatoire': window.renderObservatoire || risquesAbsents,
  '/documents': window.renderDocuments || pageAbsente, '/medicaments': renderMedicaments, '/vitesse': window.renderVitesse || pageAbsente, '/tuiles': window.renderTuiles || pageAbsente, '/technomade': window.renderTechnomade || pageAbsente,
};

// Import à terminer (reprise.js) : écran d'attente à la place de l'accueil et des pages de saisie. Urgence, fiches, plan
// familial, carte, météo et outils restent lisibles ; store.set y refuse les saisies.
const IMPORT_FERME = ['', '/', '/sauvegarde', '/notes', '/note', '/taches', '/calendrier', '/stock', '/points', '/trace', '/fiche', '/podometre', '/reglages', '/accueil', '/notifications'];
function renderImportAttente() {
  renderPage(t('Import à terminer'), `<div class="notes">${empty(t('Votre sauvegarde est gardée à part, complète. Libérez au moins {n} Mo sur le téléphone, puis réessayez.', { n: window.importAttente.besoin }),
    btn(t('Réessayer'), { kind: 'solid', id: 'impre' }))}
    <div class="plist"><a class="prow" href="#/urgence"><span>${t('Urgence')}</span><i class="chev" aria-hidden="true">${CHEV}</i></a>
    <a class="prow" href="#/bibliotheque"><span>${t('Bibliothèque')}</span><i class="chev" aria-hidden="true">${CHEV}</i></a>
    <a class="prow" href="#/outils"><span>${t('Outils')}</span><i class="chev" aria-hidden="true">${CHEV}</i></a></div></div>`);
  $('#impre').onclick = () => location.reload();
}

// ---------- Routage ----------
let current = null;
let scrollTimer;
window.addEventListener('scroll', () => {
  if (document.getElementById('hint')) homeHint();
  if (!current) return;
  clearTimeout(scrollTimer);
  const id = current;
  scrollTimer = setTimeout(() => {
    const s = store.get('scroll', {});
    s[id] = Math.round(window.scrollY);
    store.set('scroll', s);
  }, 300);
}, { passive: true });


// ----- Navigation du bas (refonte, lot 4) -----
// Onglet actif déduit de la route. Passer d'une destination principale à une autre remplace l'entrée d'historique :
// le retour ramène à l'écran d'avant, pas à chaque onglet visité.
const NAV_MAIN = ['', '/', '/bibliotheque', '/map', '/map-dl', '/outils', '/urgence'];
function navOf(path) {
  if (path === '/bibliotheque' || path === '/manuel' || path.startsWith('/c/')) return 'bibliotheque';
  if (['/map', '/map-dl', '/carte', '/ressources'].includes(path)) return 'carte';
  if (path === '/urgence') return 'urgence';
  if (['', '/', '/reglages', '/accueil', '/technomade'].includes(path) || !TOOLS[path] && !['/boussole', '/meteo', '/applis'].includes(path)) return 'accueil';
  return 'outils';
}
function setNav(path) {
  const k = navOf(path);
  document.querySelectorAll('.bottomnav .nav-i').forEach(a => {
    const on = a.dataset.nav === k;
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}
document.querySelectorAll('.bottomnav .nav-i').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  const href = a.dataset.nav === 'carte' ? (carteAny() ? '#/map' : '#/map-dl') : a.getAttribute('href');
  const here = location.hash.replace(/^#/, '').split('?')[0];
  if (location.hash === href) return window.scrollTo(0, 0);
  if (NAV_MAIN.includes(here)) location.replace(href); else location.hash = href;
}));
function route() {
  mapsCheck();
  syncIcon();
  const [path, query] = location.hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(query || '');
  // Anciennes adresses (TOOL_MOVED) qui ne sont plus des pages : remplacées par leur destination, paramètres compris.
  const moved = TOOL_MOVED['#' + path];
  if (moved && (path === '/ressources' ? !params.get('c') : !TOOLS[path] && !['/carte', '/meteo', '/boussole', '/applis', '/manuel'].includes(path))) {
    location.replace(moved + (query ? '?' + query : ''));
    return;
  }
  setNav(path);
  avisRoute(path);
  // En anglais, les pages pas encore traduites sont annoncées en français aux lecteurs d'écran.
  if (LANGUE === 'en') $('.read-view').lang = pageEnAnglais(path) ? 'en' : 'fr';
  const q = params.get('q') || '';
  const m = path.match(/^\/c\/(.+)$/);
  // Le GPS reste allumé tant que Réseau attend une position, même sur une autre page.
  if (!GPS_PAGES.includes(path) && !refreshFix && window.Offline) Offline.stop();
  onFixSet(null);
  stopTools();
  current = null;
  // Bouton ? : ouvre la partie du mode d'emploi qui porte le nom de l'outil.
  const help = HELP[path];
  const aide = () => { location.hash = `#/c/Guide?s=${encodeURIComponent(help)}`; };
  // Une page qui a aussi un menu ⋮ y range l'aide (2.0.16) : deux icônes repoussaient ? au milieu de la barre.
  const more = MORE[path] && help ? [...MORE[path], ['Aide', aide]] : MORE[path];
  $('#help').hidden = !help || !!MORE[path];
  $('#help').onclick = aide;
  $('#more').hidden = !more;
  $('#more').onclick = () => openMore(more);
  if (window.importAttente && IMPORT_FERME.includes(path)) {
    document.body.className = 'reading';
    renderImportAttente();
  } else if (m && TITLE[m[1]]) {
    current = m[1];
    document.body.className = 'reading';
    renderChapter(m[1], q, params.get('s'), params.get('f'));
  } else if (path === '/manuel') {
    document.body.className = 'reading';
    renderPage(t(MANUAL), manualIndex(), params.get('s'));
  } else if (path === '/boussole') {
    document.body.className = 'reading';
    renderCompass();
  } else if (TOOLS[path]) {
    document.body.className = 'reading';
    TOOLS[path]();
  } else if (path === '/carte') {
    document.body.className = 'reading';
    renderMap(params.get('s'));
  } else if (path === '/meteo') {
    document.body.className = 'reading';
    (window.renderWeather || meteoAbsente)();
  } else if (path === '/applis') {
    document.body.className = 'reading';
    renderApps();
  } else {
    document.body.className = 'home';
    renderHome();
    homeStats(new Date());
    $('#q').value = q;
    renderResults();
    window.scrollTo(0, 0);
  }
}

// Retour : une même page peut figurer deux fois de suite dans l'historique (trace enregistrée, page qui renvoie ailleurs) ;
// on saute ces doublons pour que le retour change toujours de page.
let backFrom = null, backTimer = null;
function markBack() { if (document.querySelector('.modal')) return; backFrom = location.hash; clearTimeout(backTimer); backTimer = setTimeout(() => { backFrom = null; }, 1500); }
$('#back').addEventListener('click', () => {
  if (history.length > 1) { markBack(); history.back(); }
  else location.hash = '#/';
});
// Entre deux entrées de même adresse, seul popstate est émis (pas hashchange).
window.addEventListener('popstate', () => { if (backFrom && location.hash === backFrom) history.back(); });
window.addEventListener('hashchange', () => {
  if (backFrom && location.hash === backFrom) return;
  backFrom = null;
  route();
});
window.addEventListener('hashchange', () => gpsIcon());
// Tirer la page vers le bas, depuis son haut : relance son actualisation (même effet que son bouton Actualiser).
const PULL_BTN = ['#dget', '#plget', '#wxget', '#rget'];
function pullAction() {
  if (location.hash.startsWith('#/actualiser')) return window.renderRefresh ? () => renderRefresh(true) : null;
  const b = PULL_BTN.map(s => $(s)).find(x => x && !x.disabled);
  return b ? () => b.click() : null;
}
const pullEl = document.createElement('div');
pullEl.className = 'pull';
pullEl.innerHTML = icon('sync');
document.body.append(pullEl);
let pullY = null, pullD = 0;
document.addEventListener('touchstart', e => {
  pullY = window.scrollY <= 0 && !document.body.classList.contains('home') && pullAction() ? e.touches[0].clientY : null;
  pullD = 0;
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (pullY === null) return;
  pullD = Math.max(0, e.touches[0].clientY - pullY);
  pullEl.style.transform = `translate(-50%, ${Math.min(pullD / 2, 80)}px) rotate(${pullD * 2}deg)`;
  pullEl.classList.toggle('on', pullD > 0);
  pullEl.classList.toggle('ready', pullD > 140);
}, { passive: true });
document.addEventListener('touchend', () => {
  if (pullY === null) return;
  const go = pullD > 140 && pullAction();
  pullY = null; pullD = 0;
  pullEl.classList.remove('on', 'ready');
  pullEl.style.transform = '';
  if (go) go();
});
// Démarrage, une fois tout le code chargé : l'horloge utilise des constantes définies dans tout le fichier
// (un appel plus haut bloquait toute la page au démarrage, en 1.22 et 1.25).
tick();
setInterval(tick, 10000);
document.addEventListener('visibilitychange', tick);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshResume(); else autoRefresh(); });
setInterval(gpsIcon, 5000);
gpsIcon();
route();
syncReminders();
// Notifications et fenêtres d'Android dans la langue choisie, même quand Offline est fermé (Langue.java).
if (window.Notifs && Notifs.langue) { if (LANGUE_CHOIX === 'auto' && Notifs.langueAuto) Notifs.langueAuto(); else Notifs.langue(LANGUE); }
if (window.Maint) onNet(Maint.online());
try { autoRefresh(); } catch (e) { console.error(e); }
try { bootShow(); } catch (e) { console.error(e); }
setTimeout(() => { bootWindow = false; }, 3000);
// Sauvegarde automatique à l'ouverture (après le premier affichage) et à la fermeture.
setTimeout(backupAuto, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden) backupAuto(); });
// Résultat d'un export ou d'un import arrivé pendant qu'Offline redémarrait (Android l'a fermé derrière le sélecteur).
setTimeout(() => { const m = window.Sauvegarde && Sauvegarde.message ? Sauvegarde.message() : ''; if (m) window.onBackup(m); }, 800);

// Fin d'un import (reprise.js). Copie illisible : dit une fois, puis la copie est supprimée.
if (window.importTermine) toast(t('Import terminé'), true);
if (window.importPerdu) uiConfirm(t('Import interrompu'), t('La copie de la sauvegarde est abîmée : certaines données peuvent manquer. Importez de nouveau votre fichier de sauvegarde.'), t('Importer une sauvegarde'), () => { window.importPerdu = false; Sauvegarde.importFini(); location.hash = '#/sauvegarde'; });

// Rappel des applications conseillées qui manquent : une fois, puis une fois après chaque nouvelle version.
function appsReminder() {
  if (!window.Apps) return;
  const miss = missingApps();
  if (!miss.length) return;
  const version = ((CONTENT.Credits || '').match(/Version ([\d.]+)/) || [])[1] || '';
  if (store.get('appsReminder', '') === version) return;
  store.set('appsReminder', version);
  const box = document.createElement('div');
  box.className = 'modal';
  box.innerHTML = `<div class="modal-card"><h2>${t('Applications conseillées')}</h2><p>${t(APPS_NOTE)}</p>
    <ul>${miss.map(([, n]) => `<li>${n}</li>`).join('')}</ul>
    <div class="actions"><button class="btn" id="mlater">${t('Plus tard')}</button><button class="btn solid" id="mget">${t('Choisir')}</button></div></div>`;
  openDialog(box);
  const close = () => box.remove();
  box.querySelector('#mlater').onclick = close;
  box.querySelector('#mget').onclick = () => { close(); uiAfterClose(() => { location.hash = '#/applis'; }); };
}

// Fenêtre de bienvenue, une seule fois (premier démarrage, ou première ouverture après la mise à jour qui l'a ajoutée) :
// présentation d'Offline et accès au mode d'emploi. Viennent ensuite la localisation, la carte du département, puis les applications.
// Localisation, une fois : autorisation d'Android, puis, si l'interrupteur « Localisation » est coupé, proposition
// de l'activer. Attend qu'aucune autre fenêtre (bienvenue, applications) ne soit ouverte.
// ----- Autonomie : localisation et réseau à chaque ouverture (décision de Jim du 11/11) -----
// Tout doit être téléchargé dès l'ouverture pour que l'app reste autonome juste après, en cas de coupure.
// Une fenêtre par manque, une seule fois par ouverture ; jamais par-dessus la page Urgence.
const AUTO_WHY = 'Pour télécharger la météo, les lieux et les risques autour de vous, et rester autonome en cas de coupure.';
let autoChecked = false;
function locationReady() { return !window.Offline || !Offline.allowed || (Offline.allowed() && locationOn()); }
function autoAsk(title, go, onGo, next) {
  const box = document.createElement('div');
  box.className = 'modal';
  box.innerHTML = `<div class="modal-card"><h2>${t(title)}</h2><p>${t(AUTO_WHY)}</p>
    <div class="actions">${btn(t('Plus tard'), { id: 'alater' })}${btn(t(go), { kind: 'solid', id: 'ago' })}</div></div>`;
  openDialog(box);
  box.querySelector('#alater').onclick = () => { box.remove(); setTimeout(next, 300); };
  box.querySelector('#ago').onclick = () => { box.remove(); onGo(); setTimeout(next, 300); };
}
function checkAutonomie() {
  if (autoChecked) return;
  if (location.hash.startsWith('#/urgence')) return window.addEventListener('hashchange', checkAutonomie, { once: true });
  if (document.querySelector('.modal')) return setTimeout(checkAutonomie, 800);
  autoChecked = true;
  const net = () => {
    if (!syncAuto()) return;
    if (!window.Maint || Maint.online()) return autoRefresh();
    autoAsk('Activer le réseau', 'Ouvrir les réglages', () => { if (Maint.openNetwork) Maint.openNetwork(); }, autoRefresh);
  };
  if (locationReady()) return net();
  autoAsk('Activer la localisation', 'Activer', () => Offline.openLocationSettings(), net);
}
if (window.Annonces) Annonces.verifier();
(function welcome() {
  if (window.importAttente) return;
  setTimeout(() => toutOffre(appsReminder), 2500);
  if (store.get('welcomed', false)) return setTimeout(checkAutonomie, 1200);
  store.set('welcomed', true);
  // Première ouverture : trois écrans, chacun peut être passé ; à la fin, localisation, réseau et téléchargement.
  const steps = [
    ['Bienvenue dans Offline', 'Trois encyclopédies, Survie, Santé et Autonomie, une carte et des outils pratiques, qui fonctionnent sans internet.',
      `<div class="onb-pics">${[['book', 'Bibliothèque'], ['map', 'Carte'], ['tools', 'Outils']].map(([k, l]) => `<span>${icon(k)}${t(l)}</span>`).join('')}</div>`],
    ['Préparer l’autonomie', 'Offline télécharge la météo, les lieux, les risques et la carte de votre département. Activez la localisation et le réseau : ensuite, tout reste utilisable sans réseau.', ''],
    ['C’est prêt', 'En bas : Accueil, Bibliothèque, Carte, Outils et SOS. En haut à droite, le bouton d’état résume la position, le réseau et les données.', ''],
  ];
  const box = document.createElement('div');
  box.className = 'modal';
  let i = 0;
  const show = () => {
    const [titre, p, extra] = steps[i], last = i === steps.length - 1;
    box.innerHTML = `<div class="modal-card welcome"><p class="onb-step">${i + 1} / ${steps.length}</p><h2>${t(titre)}</h2><p>${t(p)}</p>${extra}
      <div class="actions">${last ? btn(t('Mode d’emploi'), { id: 'wguide' }) : btn(t('Passer'), { id: 'wskip' })}${btn(last ? t('Activer et télécharger') : t('Suivant'), { kind: 'solid', id: 'wnext' })}</div></div>`;
    const done = () => { box.remove(); setTimeout(checkAutonomie, 300); };
    box.querySelector('#wnext').onclick = () => { if (last) done(); else { i++; show(); box.querySelector('#wnext').focus(); } };
    const skip = box.querySelector('#wskip');
    if (skip) skip.onclick = done;
    const guide = box.querySelector('#wguide');
    if (guide) guide.onclick = () => { done(); uiAfterClose(() => { location.hash = '#/c/Guide'; }); };
  };
  show();
  openDialog(box);
})();
