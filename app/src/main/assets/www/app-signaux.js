// ----- Antennes-relais -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
const bars = level => `<svg class="bars" viewBox="0 0 24 20" aria-hidden="true">${[0, 1, 2, 3].map(i =>
  `<rect x="${i * 6 + 1}" y="${16 - i * 5}" width="4" height="${4 + i * 5}" rx="1" class="${i < level ? 'on' : ''}"/>`).join('')}</svg>`;
function renderCells() {
  renderPage(t('Antennes-relais'), `<div class="tool cells" id="cells"><p class="empty">${t('Recherche…')}</p></div><div id="antprob"></div><div class="notes" id="antnear"></div>`);
  const sAnt = store.get('ant', null);
  const pos = () => lastFix || (sAnt ? { lat: sAnt.lat, lon: sAnt.lon, center: true } : null);
  const goBind = el => el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const [la, lo] = b.dataset.go.split(','); goToward(b.dataset.n, +la, +lo); });
  const siteSub = (x, op) => [x.ops.filter(([o]) => !op || o === op).map(([o, g]) => `${o} ${g}`).join(' · '), x.h ? `${x.h} m` : ''].filter(Boolean).join(' · ');
  const siteRow = (x, from, op) => `<button class="prow place" data-go="${x.lat},${x.lon}" data-n="${escapeHtml(x.lieu || t('Antenne'))}"><span><b>${escapeHtml(x.lieu || t('Antenne'))}</b><small>${escapeHtml(siteSub(x, op))}</small></span>
    <span class="pd"><b>${x.d < 30 ? t('Ici') : fmtDist(x.d)}</b><small>${x.d < 30 ? '' : dDir(from, x)}</small></span></button>`;
  const near = () => {
    const box = $('#antnear');
    if (!box) return;
    const from = pos(), s = store.get('ant', null), op = store.get('antOp', '');
    let h = '';
    if (s && from) {
      const all = antNear(from), ops = ANT_OPS.map(([o]) => o).filter(o => all.some(x => x.ops.some(([p]) => p === o)));
      const list = op ? all.filter(x => x.ops.some(([p]) => p === op)) : all;
      h += `<h2 class="wx-h">${t('Autour de moi')} <small>${list.length}</small></h2>`
        + `<div class="chips">${['', ...ops].map(o => `<button class="chip${o === op ? ' on' : ''}" data-aop="${o}">${o || t('Tous')}</button>`).join('')}</div>`
        + `<div class="plist">${list.slice(0, 40).map(x => siteRow(x, from, op)).join('')}</div>`
        + `<p class="attrib">ANFR · ${dataWhen(s.at)}${from.center ? ` · ${t('distances depuis le point téléchargé')}` : ''}</p>`;
    }
    box.innerHTML = h + dataButton('antennes', s, t('Télécharger les antennes autour de moi'));
    box.querySelectorAll('[data-aop]').forEach(b => b.onclick = () => { store.set('antOp', b.dataset.aop); near(); });
    goBind(box);
    dataBind(antDownload);
  };
  let probKey = '';
  const draw = () => {
    if (!$('#cells')) return;
    if (!window.Cells) { $('#cells').innerHTML = `<p class="empty">${t('Aucune antenne captée')}</p>`; return; }
    const r = JSON.parse(Cells.read());
    if (!r.perm) { $('#cells').innerHTML = `<p class="empty">${t('Position non autorisée')}</p>`; return; }
    const list = r.cells.sort((a, b) => (b.reg - a.reg) || (b.level - a.level));
    if (!list.length) { $('#cells').innerHTML = `<p class="empty">${t('Aucune antenne captée')}</p>`; return; }
    const dist = c => c.min == null ? '' : ` · ${t('{min} à {max} km', { min: num(c.min / 1000, 2), max: num(c.max / 1000, 2) })}`;
    $('#cells').innerHTML = list.map((c, i) => `<div class="cell${c.reg ? ' reg' : ''}">${bars(c.level)}
      <div><b>${c.type}${c.reg && (c.op || r.op) ? ' · ' + escapeHtml(c.op || r.op) : ''}</b>
      <span>${t('{n} %', { n: c.level * 25 })}${c.dbm != null ? ` · ${c.dbm} dBm` : ''}${dist(c)}${c.reg ? ` · ${t('utilisée')}` : ''}</span></div></div>`).join('');
    // Antenne utilisée : site probable d'après l'opérateur, la génération et la distance.
    const from = pos(), reg = list.find(c => c.reg);
    const prob = from && reg ? antProbable(from, reg, r.op) : [];
    const key = prob.map(x => `${x.lat},${x.lon},${Math.round(x.d / 10)}`).join('|');
    if (key === probKey) return;
    probKey = key;
    $('#antprob').innerHTML = prob.length ? `<h2 class="wx-h">${prob.length > 1 ? t('Antenne utilisée, probablement l\'une de celles-ci') : t('Antenne utilisée, probablement')}</h2><div class="plist">${prob.map(x => siteRow(x, from, antOp(reg.op || r.op))).join('')}</div>` : '';
    goBind($('#antprob'));
  };
  draw();
  near();
  cellTimer = setInterval(draw, 2000);
  mapFix(() => { if (location.hash.startsWith('#/antennes')) { probKey = ''; near(); draw(); } });
}

// ----- Satellites -----
const SAT_ORIGIN = {
  Galileo: t('Union européenne'), GPS: t('États-Unis'), GLONASS: t('Russie'), BeiDou: t('Chine'),
  QZSS: t('Japon'), NavIC: t('Inde'), SBAS: t('Correction de précision (EGNOS en Europe)'),
};
function renderSats() {
  renderPage(t('Satellites'), `<div class="tool cells" id="satbox"><p class="empty">${t('Recherche GPS…')}</p></div>`);
  onFixSet(s => {
    const l = satList(s);
    if (!l.length) { $('#satbox').innerHTML = `<p class="empty">${s.perm === false ? t('Position non autorisée') : t('Recherche GPS…')}</p>`; return; }
    const used = l.reduce((a, x) => a + x.used, 0), seen = l.reduce((a, x) => a + x.seen, 0);
    $('#satbox').innerHTML = meter('satm', 'satn', t('utilisés / captés'), '', seen ? used / seen : 0).replace('>—<', `>${used} / ${seen}<`) +
      `<div class="plist">${l.map(x => `<div class="prow">${bars(Math.max(0, Math.min(4, Math.round((x.sig - 20) / 6))))}
        <span>${x.n}${x.used ? ` · ${t('utilisé')}` : ''}<small>${SAT_ORIGIN[x.n] || ''}</small><small>${t('signal moyen {n} dB-Hz', { n: Math.round(x.sig) })}</small></span><b class="rv">${x.used} / ${x.seen}</b></div>`).join('')}</div>`;
  });
  if (window.Offline) Offline.start();
}
window.renderCells = renderCells; // pages ouvertes par app.js (TOOLS)
window.renderSats = renderSats;
