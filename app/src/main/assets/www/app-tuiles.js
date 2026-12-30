// ----- Choix et ordre des tuiles du tableau de bord (hud.js) -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
function renderTuiles() {
  const conf = hudConf();
  renderPage(t('Tableau de bord'), `<div class="plist ordre">${conf.map(([k, on]) => {
    const x = hudTile(k);
    return ordreRow({ k, ic: x[1], label: t(x[2]), on });
  }).join('')}</div>`);
  const box = $('#content .ordre');
  const save = () => store.set('hud', [...box.querySelectorAll('.ordre-r')].map(r => [r.dataset.k, r.querySelector('.sw').classList.contains('on')]));
  box.querySelectorAll('.sw').forEach(b => b.onclick = () => { switchSet(b, !b.classList.contains('on')); save(); });
  ordreWire(box, save);
}
function hudReset() {
  store.set('hud', null);
  renderTuiles();
}
window.renderTuiles = renderTuiles; // page ouverte par app.js (TOOLS)
window.hudReset = hudReset; // menu ⋮ (app-urgence.js)
