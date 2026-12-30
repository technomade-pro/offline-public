// ----- Page Technomade (2.59) : votre avis, crédits, annonces -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Rien ne part tout seul : la messagerie ou le navigateur s'ouvre avec le texte, l'envoi se fait là-bas.
// Seule la version d'Offline est jointe au message.

// Adresse des retours : elle ne doit être écrite nulle part ailleurs.
const TECHNO_MAIL = 'contact@weoffline.net';
const TECHNO_GITHUB = 'https://github.com/technomade-pro/offline-public/issues/new';
// Sans compte connecté, GitHub renvoie vers sa page de connexion avec cette adresse encodée une seconde fois :
// au-delà d'environ 6 500 caractères, elle échoue ou perd le texte (essais du 22/12/2026).
const TECHNO_GITHUB_MAX = 6000;
const TECHNO_TYPES = [['probleme', t('Problème')], ['idee', t('Idée')], ['autre', t('Autre')]];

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
  toast(t('Message copié'), true);
}
function technoGithub(m) {
  const url = technoGithubUrl(m);
  if (encodeURIComponent(url).length > TECHNO_GITHUB_MAX) {
    uiConfirm(t('Message trop long pour GitHub'), t('Raccourcissez-le, ou copiez-le pour le coller vous-même sur GitHub.'), t('Copier'), () => technoCopier(m));
    return;
  }
  uiConfirm(t('Publier sur GitHub ?'), t('Votre message sera visible par tout le monde. N’y mettez ni nom, ni adresse, ni position. GitHub s’ouvre dans votre navigateur avec ce texte : rien n’est publié avant votre validation.'), t('Ouvrir GitHub'),
    () => { if (window.Device) Device.openUrl(url); else window.open(url, '_blank', 'noopener'); });
}
// Ligne GitHub selon le réseau (onNet, app.js) : le texte saisi n'est pas touché.
function technoReseau(on) {
  const b = $('[data-avis="github"]');
  if (!b) return;
  b.disabled = !on;
  b.querySelector('small').textContent = on ? t('Message public, compte GitHub nécessaire') : t('Internet nécessaire');
}
// Aucune application e-mail (MainActivity.java) : seul endroit où l'adresse s'affiche. Une fenêtre, qui reste ouverte le temps de la noter.
window.onMailAbsent = () => uiConfirm(t('Aucune application e-mail'), t('Copiez le message et envoyez-le à {adresse}', { adresse: TECHNO_MAIL }), t('Copier'), () => technoCopier(technoMessage()));

function renderTechnomade() {
  const a = technoAvis(), version = versionTxt();
  renderPage('Offline', `<div class="notes settings techno">
    <h2 class="set-h">${t('Votre avis')}</h2>
    <div class="avis">${uiSeg(t('Type de message'), TECHNO_TYPES, a.type, 'avistype')}
      <textarea id="avist" rows="6" maxlength="2000" aria-label="${t('Votre message')}" placeholder="${t('Votre message')}"></textarea>
      ${listRow({ title: t('Joint au message'), val: `Offline ${version}`.trim() })}</div>
    <div class="plist">
      ${listRow({ title: t('Envoyer par e-mail'), ic: 'l-mail', data: { avis: 'mail' } })}
      ${listRow({ title: t('Publier sur GitHub'), sub: ' ', ic: 'github', data: { avis: 'github' } })}
      ${listRow({ title: t('Copier le message'), ic: 'copy', data: { avis: 'copier' }, chev: false })}</div>
    <h2 class="set-h">${t('Crédits')}</h2>
    <div class="plist">
      ${listRow({ title: 'Offline', sub: version ? `${t('Version')} ${version}` : '', ic: 'info' })}
      ${listRow({ title: t('Origine du contenu'), sub: t('Survival Manual, de ligi et ses contributeurs'), ic: 'book', href: '#/c/Credits?s=Origine' })}
      ${listRow({ title: t('Sources et licences'), sub: t('Données, cartes, icônes, GNU GPL version 3'), ic: 'layers', href: '#/c/Credits' })}</div>
    <h2 class="set-h">Offline</h2>
    <div class="plist">${listRow({ title: t('Annonces'), ic: 'bell', href: '#/annonces' })}</div></div>`);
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
    if (m.vide) return toast(t('Écrivez d’abord votre message'));
    agir[b.dataset.avis](m);
  });
  technoReseau(window.Maint ? Maint.online() : navigator.onLine);
}
window.renderTechnomade = renderTechnomade; // page ouverte par app.js (TOOLS)
window.technoReseau = technoReseau; // onNet (app-etat.js)
