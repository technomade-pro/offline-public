// ----- Page Technomade (2.59) : votre avis, crédits, annonces -----
// Chargé avant app.js : rien ici ne s'exécute avant que app.js soit chargé.
// Rien ne part tout seul : la messagerie ou le navigateur s'ouvre avec le texte, l'envoi se fait là-bas.
// Seule la version d'Offline est jointe au message.

// Adresse des retours : provisoire, à remplacer par technomade.pro@gmail.com avant la publication de la 2.59.
// Elle ne doit être écrite nulle part ailleurs.
const TECHNO_MAIL = 'mog.tylan@gmail.com';
const TECHNO_GITHUB = 'https://github.com/technomade-pro/offline-public/issues/new';
// Sans compte connecté, GitHub renvoie vers sa page de connexion avec cette adresse encodée une seconde fois :
// au-delà d'environ 6 500 caractères, elle échoue ou perd le texte (essais du 22/12/2026).
const TECHNO_GITHUB_MAX = 6000;
const TECHNO_TYPES = [['probleme', 'Problème'], ['idee', 'Idée'], ['autre', 'Autre']];

// Brouillon gardé sur le téléphone, exclu de la sauvegarde (BACKUP_SKIP, app.js).
const technoAvis = () => { const a = store.get('avisBrouillon', null) || {}; return { type: TECHNO_TYPES.some(([k]) => k === a.type) ? a.type : 'probleme', texte: String(a.texte || '') }; };
// Objet et corps du message. Une moitié d'émoji coupée par la limite de 2000 caractères ferait échouer l'encodage : retirée.
function technoMessage() {
  const { type, texte } = technoAvis(), version = `Offline ${versionTxt()}`.trim();
  return { vide: !texte.trim(), objet: `${TECHNO_TYPES.find(([k]) => k === type)[1]} · ${version}`, corps: `${texte.replace(/\p{Cs}/gu, '').trim()}\n\n${version}` };
}
const technoMailUrl = m => `mailto:${TECHNO_MAIL}?subject=${encodeURIComponent(m.objet)}&body=${encodeURIComponent(m.corps.replace(/\n/g, '\r\n'))}`;
const technoGithubUrl = m => `${TECHNO_GITHUB}?title=${encodeURIComponent(m.objet)}&body=${encodeURIComponent(m.corps)}`;
function technoCopier(m) {
  if (window.Offline) Offline.copy(m.corps); else navigator.clipboard?.writeText(m.corps);
  toast('Message copié', true);
}
function technoGithub(m) {
  const url = technoGithubUrl(m);
  if (encodeURIComponent(url).length > TECHNO_GITHUB_MAX) {
    uiConfirm('Message trop long pour GitHub', 'Raccourcissez-le, ou copiez-le pour le coller vous-même sur GitHub.', 'Copier', () => technoCopier(m));
    return;
  }
  uiConfirm('Publier sur GitHub ?', 'Votre message sera visible par tout le monde. N’y mettez ni nom, ni adresse, ni position. GitHub s’ouvre dans votre navigateur avec ce texte : rien n’est publié avant votre validation.', 'Ouvrir GitHub',
    () => { if (window.Device) Device.openUrl(url); else window.open(url, '_blank', 'noopener'); });
}
// Ligne GitHub selon le réseau (onNet, app.js) : le texte saisi n'est pas touché.
function technoReseau(on) {
  const b = $('[data-avis="github"]');
  if (!b) return;
  b.disabled = !on;
  b.querySelector('small').textContent = on ? 'Message public, compte GitHub nécessaire' : 'Internet nécessaire';
}
// Aucune application e-mail (MainActivity.java).
window.onMailAbsent = () => toast('Aucune application e-mail : copiez le message');

function renderTechnomade() {
  const a = technoAvis(), version = versionTxt();
  renderPage('Technomade', `<div class="notes settings techno">
    <h2 class="set-h">Votre avis</h2>
    <div class="avis">${uiSeg('Type de message', TECHNO_TYPES, a.type, 'avistype')}
      <textarea id="avist" rows="6" maxlength="2000" aria-label="Votre message" placeholder="Votre message"></textarea>
      ${listRow({ title: 'Joint au message', val: `Offline ${version}`.trim() })}</div>
    <div class="plist">
      ${listRow({ title: 'Envoyer par e-mail', sub: TECHNO_MAIL, ic: 'l-mail', data: { avis: 'mail' } })}
      ${listRow({ title: 'Publier sur GitHub', sub: ' ', ic: 'github', data: { avis: 'github' } })}
      ${listRow({ title: 'Copier le message', ic: 'copy', data: { avis: 'copier' }, chev: false })}</div>
    <h2 class="set-h">Crédits</h2>
    <div class="plist">
      ${listRow({ title: 'Offline est créé par Technomade', sub: version ? `Version ${version}` : '', ic: 'info' })}
      ${listRow({ title: 'Origine du contenu', sub: 'Survival Manual, de ligi et ses contributeurs', ic: 'book', href: '#/c/Credits?s=Origine' })}
      ${listRow({ title: 'Sources et licences', sub: 'Données, cartes, icônes, GNU GPL version 3', ic: 'layers', href: '#/c/Credits' })}</div>
    <h2 class="set-h">Technomade</h2>
    <div class="plist">${listRow({ title: 'Annonces', ic: 'bell', href: '#/annonces' })}</div></div>`);
  const zone = $('#avist'), types = [...document.querySelectorAll('[data-avistype]')];
  const garder = () => store.set('avisBrouillon', { type: types.find(b => b.classList.contains('on')).dataset.avistype, texte: zone.value });
  zone.value = a.texte;
  zone.oninput = garder;
  types.forEach(b => b.onclick = () => {
    types.forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    garder();
  });
  const agir = { mail: m => { location.href = technoMailUrl(m); }, github: technoGithub, copier: technoCopier };
  document.querySelectorAll('[data-avis]').forEach(b => b.onclick = () => {
    const m = technoMessage();
    if (m.vide) return toast('Écrivez d’abord votre message');
    agir[b.dataset.avis](m);
  });
  technoReseau(window.Maint ? Maint.online() : navigator.onLine);
}
