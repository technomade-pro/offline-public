// ----- Réseau -----
// Météo (ma position et villes favorites), taux de change, aide GPS et position, lieux, outils d'Autour de moi,
// recherche de mise à jour. Chaque ligne se lance seule ; les téléchargements continuent si l'on change de page,
// et l'état des lignes est gardé : en revenant, on retrouve l'avancement, sans tout relancer.
// Version F-Droid (Distribution.java) : F-Droid livre les mises à jour, Offline ne les cherche pas.
const FDROID = !!(window.Systeme && Systeme.fdroid && Systeme.fdroid());
const REFRESH = [['meteo', t('Météo de ma position')], ['villes', t('Météo des villes favorites')], ['taux', t('Taux de change')], ['gps', 'GPS'], ['lieux', t('Lieux')],
  ['risques', t('Risques')], ['antennes', t('Antennes')], ['observatoire', t('Veille nationale')], ['carburants', t('Prix des carburants')], ['cartes', t('Cartes')], ['langues', t('Langues')], ['maj', t('Version d\'Offline')]].filter(([k]) => !FDROID || k !== 'maj');
// Affichage en deux groupes : ce qui attend la position GPS (et Internet), puis ce qui n'a besoin que d'Internet.
const REFRESH_GROUPS = [['GPS', 'gps', ['gps', 'meteo', 'lieux', 'risques', 'antennes']], ['Internet', 'net', ['villes', 'taux', 'observatoire', 'carburants', 'cartes', 'langues', ...(FDROID ? [] : ['maj'])]]];
// { ligne: null (en cours) ou { ok, text } } pour la dernière actualisation de cette ouverture d'Offline.
let refreshing = null;
// Attente d'une position GPS fraîche pour Réseau, quelle que soit la page ouverte.
let refreshFix = null;
const GPS_PAGES = ['/map', '/urgence', '/boussole', '/vitesse', '/soleil', '/ciel', '/eau', '/niveau', '/satellites', '/aller', '/suivre', '/points', '/mesure', '/actualiser'];
// Date de la dernière réussite de chaque ligne ; avant la première, la date des données déjà gardées.
function lastSync(k) {
  const t = store.get('syncOk', {})[k];
  if (t) return t;
  try {
    if (k === 'meteo' && window.Meteo) return (JSON.parse(Meteo.load() || 'null') || {}).at;
    if (k === 'lieux') return (placesMeta() || {}).at;
    if (k === 'carburants') return (store.get('carbuPrix', null) || {}).at;
    if (DATA_STORE[k]) return (store.get(DATA_STORE[k], null) || {}).at;
  } catch {}
  return null;
}
// Ce qu'attend une ligne avant de pouvoir télécharger : 'net' (connexion Internet) ou 'gps' (position).
const refreshWait = {};
const RICON = {
  net: '<svg viewBox="0 0 24 24"><path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.6 16a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19.3" r="1.2" fill="currentColor"/></svg>',
  gps: '<svg viewBox="0 0 24 24"><path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/></svg>',
  run: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/></svg>',
};
const locationOn = () => !window.Offline || !Offline.locationOn || Offline.locationOn();
function refreshRow(k) {
  syncIcon();
  bootUpdate();
  const row = document.querySelector(`[data-r="${k}"]`);
  refreshBtn();
  if (!row) return;
  // Aucune actualisation lancée depuis l'ouverture de l'app : la ligne montre seulement la dernière réussite.
  if (!refreshing) {
    const vu = lastSync(k), last = row.querySelector('.rlast');
    row.className = 'rrow idle';
    row.querySelector('.rmark').innerHTML = icon(vu ? 'check' : 'minus');
    row.querySelector('.rst').textContent = vu ? dataWhen(vu) : t('Jamais actualisé');
    if (last) last.textContent = vu ? ago(Date.now() - vu) : '';
    return;
  }
  const st = refreshing[k], wait = st ? null : refreshWait[k];
  const locOff = wait === 'gps' && !locationOn();
  row.className = 'rrow' + (st ? (st.ok ? ' ok' : ' ko') : wait ? ' wait' : ' run');
  const t0 = lastSync(k);
  // Sans réseau : la date de la dernière réussite (l'icône Wi-Fi dit déjà qu'on attend Internet).
  row.querySelector('.rst').textContent = st ? st.text
    : wait === 'net' ? (t0 ? dataWhen(t0) : t('Jamais actualisé'))
    : locOff ? t('Localisation désactivée')
    : wait === 'gps' ? (k === 'gps' ? t('Recherche de la position…') : t('En attente de la position GPS'))
    : t('Téléchargement…');
  const mark = row.querySelector('.rmark');
  if (st) mark.innerHTML = icon(st.ok ? 'check' : 'sync');
  else mark.innerHTML = RICON[wait || 'run'];
  const last = row.querySelector('.rlast');
  // Dernière réussite, en court (« il y a 2 min »), la date complète en info-bulle.
  if (last) { last.textContent = t0 ? ago(Date.now() - t0) : ''; last.title = t0 ? t('Dernière réussite : {date}', { date: dataWhen(t0) }) : ''; }
  // Barre : grise et immobile pendant une attente, animée pendant le téléchargement (détaillée pour Autour de moi).
  const prog = row.querySelector('.rprog');
  if (prog) prog.innerHTML = st ? '' : wait ? (locOff && k === 'gps' ? `<button class="btn rloc">${t('Activer la localisation')}</button>` : '<div class="prog idle"></div>')
    : dataProgHtml(k) || '<div class="prog"></div>';
  const b = row.querySelector('.rloc');
  if (b) b.onclick = e => { e.stopPropagation(); Offline.openLocationSettings(); };
}
// Couleur de ⟳ (1.76) : verte si tout est à jour (moins de 7 jours, dernier essai réussi), rouge si plus rien ne l'est,
// orange entre les deux. Le GPS n'est pas une donnée synchronisée, et une ligne sans objet (aucune ville favorite) ne compte pas.
function syncIcon() {
  const keys = REFRESH.map(([k]) => k).filter(k => k !== 'gps' && !(k === 'villes' && !cities().length) && !(k === 'cartes' && !carteAny()) && !(k === 'langues' && !tradAny())), now = Date.now();
  const fresh = k => { const t = lastSync(k); return !!t && now - t <= 7 * 864e5; };
  const failed = k => refreshing && refreshing[k] && !refreshing[k].ok;
  const good = keys.filter(k => fresh(k) && !failed(k)).length;
  const st = good === keys.length ? 'ok' : keys.some(fresh) ? 'part' : 'bad';
  stSync = st;
  renderState();
}
function refreshMark(k, ok, text) {
  if (ok && !/^(Déjà|Aucune|En attente|Already|No |Waiting)/.test(text)) store.set('syncOk', { ...store.get('syncOk', {}), [k]: Date.now() });
  syncIcon();
  if (!refreshing || !(k in refreshing)) return;
  delete refreshWait[k];
  refreshing[k] = { ok, text };
  refreshRow(k);
}
function refreshSet(k, wait) {
  if (!refreshing) return;
  refreshing[k] = null;
  if (wait) refreshWait[k] = wait; else delete refreshWait[k];
  refreshRow(k);
}
const refreshNet = () => window.Maint ? Maint.online() : navigator.onLine;
// Lance une ligne, seule. Sans réseau, elle attend la connexion et part d'elle-même à son retour.
function refreshStart(k) {
  const net = refreshNet();
  refreshSet(k, null);
  if (k === 'gps') return refreshGps(true);
  if (k === 'villes' && !cities().length) return refreshMark(k, true, t('Aucune ville favorite'));
  // Lieux et risques, lourds à télécharger : en automatique, seulement s'ils datent de plus de 6 h.
  if (refreshAuto && (k === 'lieux' || k === 'risques' || k === 'antennes') && Date.now() - (lastSync(k) || 0) < 6 * 3600e3) return refreshMark(k, true, t('Déjà à jour'));
  if (!net) return refreshSet(k, 'net');
  if (k === 'meteo') {
    if (!window.Meteo) return refreshMark(k, false, t('Indisponible'));
    // Localisation coupée : la météo de ma position attend la position, comme Lieux, Risques et Ressources.
    if (locationOn()) return Meteo.refresh();
    refreshGps(false);
    if (!refreshFix) return Meteo.refresh();
    refreshFix.wait.add(k);
    return refreshSet(k, 'gps');
  }
  if (k === 'cartes') return carteSync();
  if (k === 'langues') return tradSync();
  if (k === 'villes') { const cs = cities(); return Meteo.many('cities', cs.map(c => c.lat).join(','), cs.map(c => c.lon).join(',')); }
  if (k === 'taux') return window.Rates ? Rates.refresh() : refreshMark(k, false, t('Indisponible'));
  if (k === 'maj') return window.Maint ? (refreshAuto && Maint.checkUpdateAuto ? Maint.checkUpdateAuto() : Maint.checkUpdate()) : refreshMark(k, false, t('Indisponible'));
  if (k === 'lieux' ? !window.Lieux : !window.Donnees) return refreshMark(k, false, t('Indisponible'));
  // Prix des carburants : le fichier vient avec l'Observatoire s'il est en cours (obsProcess marque alors la ligne).
  if (k === 'carburants') { if (!DATA_BUSY.observatoire && !fuelDownload()) refreshMark(k, false, t('Position inconnue')); return; }
  if (k === 'observatoire') { if (!obsDownload()) refreshMark(k, true, t('Déjà en cours')); return; }
  // Lieux, Risques et Ressources : autour d'une position fraîche.
  refreshGps(false);
  if (!refreshFix) return;
  refreshFix.wait.add(k);
  refreshSet(k, 'gps');
}
// GPS : données d'aide (réseau nécessaire), puis une position fraîche (sans réseau), 45 secondes au plus.
// Localisation coupée : l'attente dure jusqu'à son activation (bouton « Activer la localisation »).
function refreshGps(aid) {
  if (aid && refreshNet() && window.Maint && Maint.refreshGps() && refreshFix) refreshFix.aid = true;
  if (refreshFix) { if (refreshing && refreshing.gps === null) refreshSet('gps', 'gps'); return; }
  if (!window.Offline) { refreshMark('gps', false, t('Indisponible')); return; }
  refreshFix = { wait: new Set(), aid: aid && refreshNet() && window.Maint ? Maint.refreshGps() : false };
  if (refreshing && refreshing.gps === null) refreshSet('gps', 'gps');
  refreshGpsGo();
}
function refreshGpsGo() {
  if (!refreshFix || refreshFix.timer || !locationOn()) return gpsIcon();
  refreshFix.timer = setTimeout(() => refreshFixDone(null), 45000);
  Offline.start();
  gpsIcon();
}
function refreshFixDone(s) {
  const f = refreshFix;
  if (!f) return;
  refreshFix = null;
  clearTimeout(f.timer);
  const aid = f.aid ? `${t('Données d\'aide demandées')} · ` : '';
  if (s) {
    lastFix = { lat: s.lat, lon: s.lon };
    if (refreshing && refreshing.gps === null) refreshMark('gps', true, aid + t('position à ± {n} m', { n: Math.round(s.acc || 0) }));
  } else if (refreshing && refreshing.gps === null) refreshMark('gps', false, aid + t('pas de position (ciel dégagé conseillé)'));
  for (const k of f.wait) {
    refreshSet(k, null);
    if (k === 'meteo') { Meteo.refresh(); continue; }
    if (k === 'lieux') { if (!s) refreshMark(k, false, t('Position inconnue')); else if (!placesDownload()) refreshMark(k, true, t('Déjà en cours')); continue; }
    // Sans position fraîche, Risques et Ressources partent de la dernière position connue.
    const busy = DATA_BUSY[k];
    if (!(k === 'risques' ? risqDownload() : k === 'antennes' ? antDownload() : resDownload())) refreshMark(k, !!busy, busy ? t('Déjà en cours') : t('Position inconnue'));
  }
  const path = location.hash.replace(/^#/, '').split('?')[0];
  if (!GPS_PAGES.includes(path) && window.Offline) Offline.stop();
  gpsIcon();
}
// Position reçue (appelé par onSensors avant la page ouverte).
function refreshOnFix(s) {
  if (s.lat != null && !(s.t && Date.now() - s.t > 120000)) {
    const was = gpsFixAt;
    gpsFixAt = Date.now();
    if (Date.now() - was > 60000) gpsIcon();
    if (refreshFix) refreshFixDone(s);
  }
}
// Retour dans Offline (par exemple depuis le réglage de la localisation) : l'attente du GPS reprend.
function refreshResume() {
  gpsIcon();
  if (refreshFix) { refreshGpsGo(); if (refreshing) Object.keys(refreshWait).forEach(refreshRow); }
}
// ----- Icône GPS de la barre du haut -----
// Verte : localisation active (pleine si une position vient d'arriver) ; orange : recherche en cours ;
// grise et barrée : localisation coupée ou non autorisée (un appui ouvre le réglage).
let gpsFixAt = 0;
function gpsIcon() {
  const on = locationOn();
  if (on && locWas === false) setTimeout(autoRefresh, 0);
  locWas = on;
  const path = location.hash.replace(/^#/, '').split('?')[0];
  const searching = (refreshFix && refreshFix.timer) || GPS_PAGES.includes(path) && path !== '/actualiser';
  const st = !on ? 'off' : Date.now() - gpsFixAt < 120000 ? 'ok' : searching ? 'search' : 'idle';
  stGps = st;
  renderState();
}

// Bouton « Tout actualiser » : grisé tant qu'une actualisation est en cours.
let refreshAuto = false;
function refreshBtn() {
  const b = $('#netgo');
  if (!b) return;
  const running = refreshing && REFRESH.some(([k]) => refreshing[k] === null);
  // Fin d'une synchronisation : bilan annoncé une fois.
  if (b.disabled && !running && refreshing) {
    const res = Object.values(refreshing).filter(Boolean), ko = res.filter(r => !r.ok).length;
    announce(ko ? t('Synchronisation terminée, {n} échec|Synchronisation terminée, {n} échecs', { n: ko }) : t('Synchronisation terminée'));
  }
  b.disabled = !!running;
  b.textContent = running ? t('Synchronisation…') : t('Synchroniser');
}
function refreshAll(auto = false) {
  refreshAuto = auto;
  refreshing = Object.fromEntries(REFRESH.map(([k]) => [k, null]));
  Object.keys(refreshWait).forEach(k => delete refreshWait[k]);
  REFRESH.forEach(([k]) => refreshStart(k));
}
// La page montre l'état ; rien ne part sans un appui sur « Tout actualiser » (ou en tirant la page vers le bas).
function renderRefresh(force) {
  if (/[?&]go=1/.test(location.hash)) history.replaceState(null, '', '#/actualiser');
  const label = Object.fromEntries(REFRESH);
  const row = k => `<div class="rrow" data-r="${k}"><i class="rmark">…</i><div class="rtxt"><div class="rl1"><b>${label[k]}</b><small class="rlast"></small></div><small class="rst">${t('En cours…')}</small><div class="rprog"></div></div></div>`;
  renderPage(t('Synchronisation'), `<div class="notes"><button class="btn solid wide" id="netgo">${t('Tout actualiser')}</button>${REFRESH_GROUPS.map(([title, ic, keys]) =>
    `<h2 class="wx-h rgroup">${RICON[ic]}${title}</h2><div class="plist">${keys.filter(k => (k !== 'cartes' || carteAny()) && (k !== 'langues' || tradAny())).map(row).join('')}</div>`).join('')}</div>`);
  // Un appui sur une ligne la resynchronise seule (2.0.29 : toutes les lignes, plus seulement celles en échec), sauf si elle tourne déjà.
  document.querySelectorAll('[data-r]').forEach(row => row.onclick = () => { if (refreshing && refreshing[row.dataset.r] === null) return; refreshAuto = false; refreshing = refreshing || {}; refreshStart(row.dataset.r); refreshRow(row.dataset.r); });
  $('#netgo').onclick = () => { refreshAll(); REFRESH.forEach(([k]) => refreshRow(k)); };
  if (force === true && !(refreshing && REFRESH.some(([k]) => refreshing[k] === null))) refreshAll();
  REFRESH.forEach(([k]) => refreshRow(k));
}
window.onUpdateCheck = r => {
  // Version installée affichée dans tous les cas (demande de Jim, 1.72).
  const v = window.VERSION ? `v${versionTxt()}` : '';
  const text = r === 'found' ? t('Nouvelle version proposée') + (v ? ` · ${t('installée : {v}', { v })}` : '') : r === 'none' ? t('Offline est à jour') + (v ? ` · ${v}` : '') : t('Pas de connexion') + (v ? ` · ${t('{v} installée', { v })}` : '');
  refreshMark('maj', r !== 'error', text);
};
// Icône ⟳ de l'accueil : verte avec du réseau, grise sans.
// Tout actualiser, automatiquement : au lancement d'Offline, au retour d'internet ou de la localisation,
// et quand on quitte l'app (les téléchargements continuent tant qu'Android la garde en mémoire).
// Pas deux fois en 10 minutes, ni pendant une actualisation en cours.
let netWas = null, locWas = null;
// ----- Bouton d'état et panneau d'état (refonte, lot 4) -----
// Un seul bouton résume la position, le réseau et la synchronisation. Sa forme change avec l'état (point plein,
// anneau, barré, contour), pas seulement sa couleur ; un appui ouvre le panneau d'état.
let stGps = 'idle', stSync = 'ok', stNet = true;
const STATES = {
  ok: ['GPS', 'Position et données à jour'],
  search: ['Recherche', 'Recherche de la position'],
  gpsoff: ['GPS coupé', 'Localisation désactivée'],
  offline: ['Hors ligne', 'Hors ligne, tout reste utilisable'],
  stale: ['À jour ?', 'Données à synchroniser'],
};
function stateKey() {
  if (!stNet) return 'offline';
  if (stGps === 'off') return 'gpsoff';
  if (stGps === 'search') return 'search';
  return stSync === 'ok' ? 'ok' : 'stale';
}
function renderState() {
  const k = stateKey(), [word, say] = STATES[k];
  document.querySelectorAll('.state').forEach(b => {
    b.className = 'state ' + k;
    b.setAttribute('aria-label', t('{etat}. Ouvre le panneau d’état', { etat: t(say) }));
    b.querySelector('.state-t').textContent = t(word);
  });
}
function openStatePanel() {
  const pos = lastFix ? `${lastFix.lat.toFixed(5)}, ${lastFix.lon.toFixed(5)}` : '';
  const gpsTxt = t({ off: 'Localisation désactivée', ok: 'Position reçue', search: 'Recherche de la position…', idle: 'Localisation activée' }[stGps]);
  const syncTxt = t({ ok: 'Données à jour', part: 'Synchronisation partielle', bad: 'Données à synchroniser' }[stSync]);
  const box = document.createElement('div');
  box.className = 'modal sheet';
  box.innerHTML = `<div class="modal-card"><h2>${t('État')}</h2>
    <div class="plist">
      ${listRow({ title: t('Position'), sub: pos ? `${gpsTxt} · ${pos}` : gpsTxt, data: { st: 'loc' }, cls: stGps === 'off' ? 'off' : '' })}
      ${listRow({ title: t('Réseau'), sub: stNet ? t('Connecté') : t('Hors ligne, tout reste utilisable'), data: { st: 'net' }, cls: stNet ? '' : 'off' })}
      ${listRow({ title: t('Synchronisation'), sub: syncTxt, data: { st: 'sync' } })}
      ${toutPeut() ? listRow({ title: t('Tout télécharger'), sub: toutResume(), data: { st: 'tout' } }) : ''}
    </div>
    <div class="actions">${btn(t('Fermer'), { id: 'stclose' })}${btn(t('Synchroniser'), { kind: 'solid', id: 'stsync' })}</div></div>`;
  openDialog(box);
  const close = () => box.remove();
  // Fermer, puis agir une fois la fenêtre sortie de l'historique (uiAfterClose, ui.js).
  const then = fn => { close(); uiAfterClose(fn); };
  box.querySelector('#stclose').onclick = close;
  box.querySelector('#stsync').onclick = () => then(() => { location.hash = '#/actualiser?go=1'; });
  // Position : réglage de localisation du téléphone ; Réseau : réglages réseau ; Synchronisation : sa page.
  const ACT = {
    loc: () => { if (window.Offline && Offline.openLocationSettings) Offline.openLocationSettings(); else location.hash = '#/satellites'; },
    net: () => { if (window.Maint && Maint.openNetwork) Maint.openNetwork(); },
    sync: () => { location.hash = '#/actualiser'; },
    tout: () => { location.hash = '#/tout'; },
  };
  box.querySelectorAll('[data-st]').forEach(b => b.onclick = () => then(ACT[b.dataset.st]));
  box.addEventListener('click', e => { if (e.target === box) close(); });
}
document.querySelectorAll('.state').forEach(b => b.addEventListener('click', openStatePanel));

// ----- Écran de synchronisation au démarrage (2.44, demande de Jim) -----
// Après le splash, sur la couleur du thème : titre, version, pourcentage et journal façon terminal de la synchronisation
// automatique. L'accueil apparaît quand tout est fini, au plus tard après 10 s (le reste continue en arrière-plan),
// ou sur « Passer ». Seulement à l'ouverture sur l'accueil, avec Internet et une synchronisation réellement lancée.
var boot = null, bootWindow = true;
const bootKeys = () => REFRESH.map(([k]) => k).filter(k => !(k === 'cartes' && !carteAny()) && !(k === 'langues' && !tradAny()));
const BOOT_NOMS = { gps: 'Position', meteo: 'Météo', villes: 'Villes', taux: 'Taux de change', lieux: 'Lieux', risques: 'Risques', antennes: 'Antennes',
  observatoire: 'Veille nationale', carburants: 'Carburants', cartes: 'Cartes', langues: 'Langues', maj: 'Version' };
// 2.46 (demande de Jim) : l'animation dure toujours environ 7 secondes, même si la synchronisation est déjà faite
// (moins de 10 min), finit très vite ou ne peut pas partir (hors ligne) : les lignes s'écrivent une à une, puis le O s'éteint.
const BOOT_MIN = 3900, BOOT_MAX = 10000, BOOT_LIGNE = 1800, BOOT_PAS = 250;
function bootShow() {
  if (boot || !syncAuto() || !/^#?\/?$/.test(location.hash)) return;
  const el = document.createElement('div');
  el.id = 'boot';
  el.innerHTML = `<div class="boot-hd"><b class="logo on" aria-label="${'Offline'}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-onoff"/></svg><span>ffline</span></b>${window.VERSION ? `<small>v${uiEsc(versionTxt())}</small>` : ''}</div>
    <div class="boot-body"><div class="boot-ring" role="progressbar" aria-valuemin="0" aria-valuemax="100"><svg viewBox="0 0 130 130" aria-hidden="true"><circle class="bg" cx="65" cy="65" r="56"/><circle class="fg" cx="65" cy="65" r="56"/></svg><i></i><span>${t('{n} %', { n: 0 })}</span></div>
    <div class="boot-log">${bootKeys().map(k => `<div class="boot-l" data-b="${k}"><span>${t(BOOT_NOMS[k])}</span><div class="boot-tr"><i></i></div><em></em></div>`).join('')}</div>
    <button class="boot-skip">${t('Passer')}</button></div>`;
  document.body.append(el);
  // Le titre, au centre comme sur le splash, remonte quand celui-ci s'efface ; le O reste allumé pendant la synchronisation.
  setTimeout(() => el.classList.add('up'), 1450);
  boot = { el, at: Date.now(), timer: setTimeout(bootHide, BOOT_MAX), tick: setInterval(bootUpdate, 120) };
  el.querySelector('.boot-skip').onclick = bootHide;
  bootUpdate();
}
// État d'une ligne : celui de la synchronisation en cours, sinon la dernière réussite (déjà synchronisé, ou hors ligne).
function bootEtat(k) {
  if (refreshing && k in refreshing) return refreshing[k];
  const t = lastSync(k);
  return t ? { ok: true, text: ago(Date.now() - t) } : { ok: false, text: refreshNet() ? 'jamais' : 'hors ligne' };
}
// Fin (2.45, demande de Jim) : le bouton du O est appuyé et s'éteint, le logo reste un instant éteint, puis l'accueil.
function bootHide(e) {
  if (!boot) return;
  const { el, timer, tick } = boot, quick = !!e;
  boot = null;
  clearTimeout(timer);
  clearInterval(tick);
  const later = (ms, f) => setTimeout(f, quick ? ms / 2 : ms);
  later(900, () => el.classList.add('press'));
  later(1200, () => el.querySelector('.logo').classList.remove('on'));
  later(2600, () => el.classList.add('out'));
  later(3400, () => el.remove());
}
// 2.48 (demande de Jim) : une barre par ligne. Pendant le téléchargement, la barre avance avec son pourcentage
// (estimé : les téléchargements ne donnent pas tous leur progression) ; à la fin, le temps depuis la dernière synchronisation.
// Déjà à jour : barre pleine d'un coup ; échec : barre arrêtée, plus pâle, avec la date de la dernière réussite.
function bootUpdate() {
  if (!boot) return;
  const keys = bootKeys(), now = Date.now();
  let done = 0;
  keys.forEach((k, n) => {
    const l = boot.el.querySelector(`[data-b="${k}"]`);
    if (!l) return;
    const vu = boot.at + BOOT_LIGNE + n * BOOT_PAS;
    if (now < vu) { l.className = 'boot-l'; return; }
    const st = bootEtat(k), bar = l.querySelector('i'), em = l.querySelector('em');
    l.className = 'boot-l in' + (st ? (st.ok ? ' b-ok' : ' b-ko') : '');
    if (st) {
      done++;
      if (st.ok) bar.style.width = '100%';
      const der = lastSync(k);
      em.textContent = der ? ago(now - der) : st.ok ? t('à l’instant') : refreshNet() ? t('jamais') : t('hors ligne');
    } else {
      const pc = Math.round(92 * (1 - Math.exp(-(now - vu) / 1800)));
      bar.style.width = pc + '%';
      em.textContent = t('{n} %', { n: pc });
    }
  });
  const pc = Math.round(100 * done / keys.length);
  boot.el.querySelector('.fg').style.strokeDashoffset = 352 * (1 - done / keys.length);
  boot.el.querySelector('.boot-ring span').textContent = t('{n} %', { n: pc });
  boot.el.querySelector('.boot-ring').setAttribute('aria-valuenow', pc);
  // Tout est affiché et terminé : extinction du O, pas avant BOOT_MIN (au plus tard BOOT_MAX, minuterie de bootShow).
  if (done === keys.length && !boot.fin) { boot.fin = true; clearTimeout(boot.timer); boot.timer = setTimeout(bootHide, Math.max(0, boot.at + BOOT_MIN - now)); }
}
// Réglages › Synchroniser au démarrage (2.59), activé par défaut : coupé, plus rien ne part seul ; la page Synchronisation
// et les boutons Actualiser marchent toujours.
const syncAuto = () => store.get('syncAuto', true) !== false;
function autoRefresh() {
  if (!syncAuto()) return;
  if (refreshing && REFRESH.some(([k]) => refreshing[k] === null)) return;
  if (Date.now() - store.get('autoRefreshAt', 0) < 10 * 60e3) return;
  store.set('autoRefreshAt', Date.now());
  refreshAll(true);
  // Synchronisation lancée à l'ouverture même d'Offline : écran de démarrage.
  if (bootWindow && !boot) bootShow();
  REFRESH.forEach(([k]) => refreshRow(k));
}
// Icône réseau : verte avec une connexion, rouge sans ; un appui ouvre le réglage des connexions d'Android (1.75).
window.onNet = on => {
  stNet = on;
  renderState();
  technoReseau(on);
  if (on && netWas === false) autoRefresh();
  netWas = on;
  if (on) { carteWifi(); toutReprend(); }
  // Les lignes de Réseau qui attendaient la connexion partent d'elles-mêmes.
  if (on && refreshing) Object.keys(refreshWait).filter(k => refreshWait[k] === 'net').forEach(refreshStart);
};

