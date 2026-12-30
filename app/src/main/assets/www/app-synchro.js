// ----- Page Synchronisation -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// La synchronisation elle-même, automatique ou non, reste dans app-etat.js.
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
window.renderRefresh = renderRefresh; // page ouverte par app.js (TOOLS), ou tirée vers le bas
