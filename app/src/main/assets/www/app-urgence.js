// ----- Urgence -----
// Tout sur un écran : appels (composeur prérempli, rien ne part seul), position à lire ou à envoyer, lieux de
// secours les plus proches (lieux de la Carte), gestes, signaux, fiche médicale du Plan familial.
const URG_CALLS = [['112', 'Urgence, sur tout réseau'], ['15', 'SAMU'], ['18', 'Pompiers'], ['17', 'Police'], ['114', 'SMS']];
const URG_PLACES = [['Défibrillateur', 'emergency=defibrillator', 'l-aed'], ['Pompiers', 'amenity=fire_station', 'l-fire'], ['Gendarmerie ou police', 'amenity=police', 'l-police-badge'],
  ['Pharmacie', 'amenity=pharmacy', 'l-capsule'], ['Hôpital', 'amenity=hospital', 'l-hospital']];
const URG_GESTES = [['Gestes qui sauvent', '#/c/Medicine?s=' + encodeURIComponent('LES GESTES QUI SAUVENT')], ['Urgences médicales', '#/c/Medicine?s=' + encodeURIComponent('LES URGENCES MÉDICALES')],
  ['Hémorragie', '#/c/m-hemorragie'], ['État de choc', '#/c/m-etat-de-choc-circulatoire'], ['AVC', '#/c/m-accident-vasculaire-cerebral'],
  ['Choc anaphylactique', '#/c/m-choc-anaphylactique'], ['Brûlure', '#/c/m-brulure'], ['Noyade', '#/c/m-noyade']];
// Fiche médicale du plan familial (pfms.js), affichée sur SOS.
const URG_MED = [['medic.sang', 'Groupe sanguin'], ['medic.allergies', 'Allergies'], ['medic.traitements', 'Traitements et maladies']];
let urgFix = null, urgAddr = '', urgAsked = false;
// Texte envoyé par SMS ou copié : une phrase entière, avec ou sans adresse. Sans « ± » : ce signe n'est pas dans l'alphabet
// GSM-7, il fait passer tout le SMS en Unicode (70 caractères par partie au lieu de 160).
const urgCoord = (v, p, n) => `${num(Math.abs(v), 5)}° ${v >= 0 ? p : n}`;
function urgPosText() {
  if (!urgFix) return '';
  const { lat, lon } = urgFix;
  const pos = `${lat.toFixed(5)}, ${lon.toFixed(5)}${urgFix.acc ? `, ${t('précision {m} m', { m: Math.round(urgFix.acc) })}` : ''}`;
  const lien = `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=17/${lat.toFixed(5)}/${lon.toFixed(5)}`;
  return urgAddr ? t('Je suis ici : {pos}, près de {adresse}. Carte : {lien}', { pos, adresse: urgAddr, lien }) : t('Je suis ici : {pos}. Carte : {lien}', { pos, lien });
}
let urgSaid = null;
function urgDrawPos() {
  const el = $('#urgpos');
  if (!el) return;
  if (!urgFix) {
    // Pas de fenêtre ici (elle cacherait les appels) : un bouton dans la carte « Ma position ».
    const refused = window.Offline && Offline.allowed && !Offline.allowed(), off = !refused && !locationOn();
    el.innerHTML = `<p class="empty">${refused ? t('Position non autorisée') : off ? t('Localisation désactivée') : t('Recherche GPS…')}</p>`
      + (refused || off ? `<div class="actions">${btn(refused ? t('Autoriser la position') : t('Activer la localisation'), { kind: 'solid', id: 'urgallow' })}</div>` : '');
    if (refused || off) $('#urgallow').onclick = () => Offline.openLocationSettings();
    return;
  }
  const palier = !urgFix.acc ? 0 : urgFix.acc <= 20 ? 1 : urgFix.acc <= 100 ? 2 : 3;
  if (palier !== urgSaid) { urgSaid = palier; announce(urgFix.acc ? t('Position reçue, précision {m} mètres', { m: Math.round(urgFix.acc) }) : t('Position reçue')); }
  el.innerHTML = `<div class="urg-coord">${urgCoord(urgFix.lat, 'N', 'S')} · ${urgCoord(urgFix.lon, 'E', t('O'))}</div>
    <small>${urgFix.acc ? `± ${Math.round(urgFix.acc)} m` : ''}${urgAddr ? ` · ${t('près de {adresse}', { adresse: escapeHtml(urgAddr) })}` : ''}</small>
    <div class="actions"><a class="btn solid" href="sms:?body=${encodeURIComponent(urgPosText())}">${t('Envoyer par SMS')}</a><button class="btn" id="urgcopy">${t('Copier')}</button></div>`;
  $('#urgcopy').onclick = () => { if (window.Offline) Offline.copy(urgPosText()); toast(t('Position copiée'), true); };
  // Adresse la plus proche, une fois, s'il y a du réseau (Géoplateforme, comme Mes points).
  if (!urgAsked && !urgAddr && window.Geo && window.Maint && Maint.online() && (!urgFix.acc || urgFix.acc < 200)) { urgAsked = true; Geo.reverse(urgFix.lat, urgFix.lon); }
}
function urgGeo(r) {
  const f = r && !r.error && r.features && r.features[0];
  if (f) { urgAddr = f.properties.label; urgDrawPos(); }
}
function renderUrgence() {
  urgAddr = ''; urgAsked = false; urgSaid = null;
  const p = pf(), from = placesFrom(placesMeta());
  const call = ([n, l], i) => `<a class="urg-call${i ? '' : ' main'}" href="${n === '114' ? 'sms:114' : 'tel:' + n}" aria-label="${n === '114' ? t('Envoyer un SMS au 114') : t('Appeler le {numero}', { numero: n })}, ${t(l)}"><b>${n}</b><small>${t(l)}</small></a>`;
  const place = ([l, tag, ic]) => {
    const n = from ? nearby(tag, from)[0] : null;
    return n ? listRow({ title: t(l), sub: n.name, val: `${fmtDist(n.d)} ${dDir(from, n)}`, ic, data: { go: `${n.lat},${n.lon}`, n: n.name || t(l) } })
      : listRow({ title: t(l), trail: t('Aucun'), ic });
  };
  const relais = [pfGet(p, 'relais.nom'), pfGet(p, 'relais.tel')].filter(pfFilled).join(' · ');
  const med = [...URG_MED.map(([k, l]) => [l, pfGet(p, k)]), ['Proche à prévenir', relais]].filter(([, v]) => pfFilled(v));
  const [kn, kt] = kitStats(), kit = kitData(), rdv = pfGet(p, 'evac.rdv');
  renderPage(t('Urgence'), `<div class="notes urgp">
    <div class="urg-calls">${URG_CALLS.map(call).join('')}</div>
    <h2 class="wx-h">${t('Ma position')}</h2><div class="urg-pos" id="urgpos"></div>
    ${avisEncadre()}
    <h2 class="wx-h">${t('Le plus proche')}</h2><div class="plist">${URG_PLACES.map(x => [from ? (nearby(x[1], from)[0] || { d: Infinity }).d : 0, place(x)]).sort((a, b) => a[0] - b[0]).map(x => x[1]).join('')}${listRow({ title: t('Voir sur la carte'), href: '#/map?f=secours', ic: 'map' })}</div>
    <h2 class="wx-h">${t('Gestes')}</h2><div class="chips">${URG_GESTES.map(([l, h]) => `<a class="chip" href="${h}">${t(l)}</a>`).join('')}</div>
    <h2 class="wx-h">${t('Se signaler')}</h2><div class="actions"><a class="btn" href="#/lampe">${icon('torch')}${t('SOS lumineux')}</a><a class="btn" href="#/sifflet">${icon('whistle')}${t('Sifflet')}</a></div>
    <h2 class="wx-h">${t('Fiche médicale')}</h2>${med.length ? `<dl class="coords">${med.map(([l, v]) => `<dt>${t(l)}</dt><dd>${escapeHtml(String(v)).replace(/\n/g, '<br>')}</dd>`).join('')}</dl>` : ''}
    <h2 class="wx-h">${t('Se préparer')}</h2><div class="plist">${listRow({ title: t('Plan familial de mise en sûreté'), sub: rdv ? t('Rendez-vous : {lieu}', { lieu: rdv }) : '', href: '#/pims', ic: 'shield' })}${listRow({ title: t('Kit d\'urgence'), sub: [kit.ou, t('{fait} sur {total}', { fait: kn, total: kt })].filter(Boolean).join(' · '), href: '#/kit', ic: 'bag' })}</div></div>`);
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const [la, lo] = b.dataset.go.split(','); goToward(b.dataset.n, +la, +lo); });
  urgFix = lastFix ? { ...lastFix } : null;
  urgDrawPos();
  // SOS (2.0) : la position est relancée ; si les lieux téléchargés sont loin d'elle (« Chercher ici » ailleurs, trajet),
  // ils sont retéléchargés autour d'elle, et « Le plus proche » se redessine à leur arrivée.
  onFixSet(s => {
    if (s.lat == null) return;
    lastFixSet({ lat: s.lat, lon: s.lon }); urgFix = { lat: s.lat, lon: s.lon, acc: s.acc }; urgDrawPos();
    const meta = placesMeta();
    // Une relance au plus toutes les 2 minutes : un échec de téléchargement ne boucle pas.
    if (Date.now() - (renderUrgence.relance || 0) > 120e3 && (!meta || distM(lastFix, meta) > 7000) && (window.Maint ? Maint.online() : navigator.onLine)) { renderUrgence.relance = Date.now(); placesDownload(); }
  });
  if (window.Offline) Offline.start();
}

// ----- Livres EPUB -----
// Fichiers www/epub/*.epub (tools/build-epub.mjs), enregistrés où l'on veut par Impression.java.
const EPUB_EN = { 'offline-encyclopedie-de-survie': 'offline-survival', 'offline-encyclopedie-medicale': 'offline-health', 'offline-encyclopedie-autonomie': 'offline-self-reliance', 'offline-mode-d-emploi': 'offline-user-guide' };
function exportEpub(livre) {
  const name = LANGUE === 'en' && EPUB_EN[livre] || livre;
  if (window.Impression && Impression.exportAsset) Impression.exportAsset('epub/' + name + '.epub', name + '.epub');
  else location.href = 'epub/' + name + '.epub';
}
// Menu ⋮ de la barre de lecture (refonte, lot 6) : exports des encyclopédies et du mode d'emploi.
const printGuide = () => { const titre = `Offline ${versionTxt()} - ${t('Mode d\'emploi§fichier')}`; if (window.Impression) Impression.print(titre); else window.print(); };
const MORE = {
  '/historique': [['Vider l’historique', () => uiAfterClose(() => openMore([['Vider', () => { if (window.Historique) Historique.vider(); else store.set('histTest', []); route(); }]], 'Vider l’historique ?'))]],
  '/tuiles': [['Rétablir', () => hudReset()]],
  '/manuel': [['Exporter en EPUB', () => exportEpub('offline-encyclopedie-de-survie')]],
  [`/c/${ENCYCLO}`]: [['Exporter en EPUB', () => exportEpub('offline-encyclopedie-medicale')]],
  [`/c/${AUTO}`]: [['Exporter en EPUB', () => exportEpub('offline-encyclopedie-autonomie')]],
  '/c/Guide': [['Exporter en PDF', printGuide], ['Exporter en EPUB', () => exportEpub('offline-mode-d-emploi')]],
  '/stock': [['Exporter en tableau (Excel)', () => stockExport()], ['Imprimer ou exporter en PDF', () => stockPrint()]],
  // Cartes (lot 8) : la réponse arrive dans onCartesVerif (carte.js), qui reprend aussi une carte republiée.
  '/map-dl': [['Vérifier les mises à jour', () => {
    if (!window.Cartes) return;
    if (!(window.Maint ? Maint.online() : navigator.onLine)) return toast(t('Pas de réseau'));
    toast(t('Vérification…'));
    carteAutoSet(false);
    Cartes.verifier();
  }]],
};
// Icône d'une action du menu ⋮, d'après son libellé (2.59).
const moreIc = l => [[/favoris/i, 'star-on'], [/imprimer|pdf/i, 'print'], [/epub/i, 'book'], [/tableau/i, 'stock'], [/vider|supprimer/i, 'trash'], [/lire|lecture|écouter|voix/i, 'voix'],
  [/rétablir|vérifier/i, 'sync'], [/partager/i, 'share'], [/aide/i, 'help'], [/ajouter/i, 'plus'], [/modifier|renommer/i, 'edit']].reduce((r, [re, k]) => r || (re.test(l) ? k : ''), '');
// items : [libellé, action, icône, classe] ; icône et classe facultatives. sub : ligne grise sous le titre.
function openMore(items, title = $('#title').textContent, sub = '') {
  const box = document.createElement('div');
  box.className = 'modal sheet';
  box.innerHTML = `<div class="modal-card"><h2>${escapeHtml(title)}</h2>${sub ? `<p class="sheet-sub">${escapeHtml(sub)}</p>` : ''}
    <div class="plist menu">${items.map(([l, , ic, cls], i) => listRow({ title: t(l), data: { more: i }, ic: ic || moreIc(l), cls })).join('')}</div>
    <div class="actions">${btn(t('Annuler'), { data: { ferme: 1 } })}${btn(t('Fermer'), { kind: 'solid', data: { ferme: 1 } })}</div></div>`;
  openDialog(box);
  box.querySelectorAll('[data-ferme]').forEach(b => b.onclick = () => box.remove());
  box.onclick = e => { if (e.target === box) box.remove(); };
  box.querySelectorAll('[data-more]').forEach(b => b.onclick = () => { box.remove(); items[+b.dataset.more][1](); });
}
window.onEpub = ok => { if (ok !== 'cancel') toast(ok === 'ok' ? t('Livre enregistré') : t('Échec de l\x27enregistrement'), ok === 'ok'); };

