// ----- Partager l'application -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
const SHARE_URL = 'https://github.com/technomade-pro/offline-public/releases/latest/download/offline.apk';
function renderShare() {
  renderPage(t('Partager l\'application'), `<div class="tool share">
    <img class="qr" src="img/qr-offline.svg" alt="${t('QR code du téléchargement d\'Offline')}">
    <p class="share-url">${SHARE_URL}</p>
    <div class="actions"><button class="btn solid" id="slink">${t('Lien par SMS, e-mail ou messagerie')}</button><button class="btn" id="sapk">${t('Application par Bluetooth ou Quick Share')}</button></div></div>`);
  $('#slink').onclick = () => { if (window.Device) Device.shareText(t('Offline, encyclopédie de survie hors ligne : {lien}', { lien: SHARE_URL })); };
  $('#sapk').onclick = () => { if (window.Device) Device.shareApk(); };
}
window.renderShare = renderShare; // page ouverte par app.js (TOOLS)
