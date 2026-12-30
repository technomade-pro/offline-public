// ----- Page Mes points -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Points enregistrés, dernière position et réponse de la recherche d'adresse restent dans app-navigation.js.
function parseCoords(s) {
  const m = s.replace(/,(?=\d)/g, '.').match(/(-?\d+(?:\.\d+)?)[^\d-]+(-?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const lat = +m[1], lon = +m[2];
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
function renderPoints() {
  const list = points();
  renderPage(t('Points'), `<div class="notes">
    <div class="actions"><button class="btn solid" id="phere">${t('Ma position')}</button></div>
    <form class="todo-add" id="pcoord"><input id="pc" placeholder="${t('Coordonnées (ex. 48.8566, 2.3522)')}" inputmode="decimal" autocomplete="off">
      <div class="todo-row"><input id="pcname" placeholder="${t('Nom')}"><button class="btn solid">${t('Ajouter')}</button></div></form>
    <form class="todo-add" id="paddr"><div class="todo-row"><input id="pa" placeholder="${t('Adresse en France')}" autocomplete="off"><button class="btn">${t('Chercher')}</button></div></form>
    <div id="pres"></div>
    ${list.length ? `<div class="plist places">${list.map(p => goRow({ data: { pt: p.id }, href: `#/aller?pt=${p.id}`, aria: t('Aller vers {nom}', { nom: p.name }),
      html: `<b>${escapeHtml(p.name)}</b><small>${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}</small>${p.addr ? `<small>${escapeHtml(p.addr === 'Adresse introuvable' ? t(p.addr) : p.addr)}</small>` : ''}` })).join('')}</div>` : ''}
  </div>`);
  const add = (name, lat, lon, addr) => store.set('points', [{ id: Date.now().toString(36), name, lat, lon, addr: addr || '' }, ...points()]);
  $('#phere').onclick = () => {
    if (!lastFix) { $('#pres').innerHTML = `<p class="empty">${t('Recherche GPS…')}</p>`; return; }
    add(t('Position du {date} à {heure}', { date: new Date().toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }), heure: fmtTime(new Date()) }), lastFix.lat, lastFix.lon);
    renderPoints();
  };
  $('#pcoord').onsubmit = e => {
    e.preventDefault();
    const c = parseCoords($('#pc').value);
    if (!c) { $('#pres').innerHTML = `<p class="wx-err">${t('Coordonnées non reconnues')}</p>`; return; }
    add($('#pcname').value.trim() || `${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}`, c.lat, c.lon);
    renderPoints();
  };
  $('#paddr').onsubmit = e => {
    e.preventDefault();
    const q = $('#pa').value.trim();
    if (!q || !window.Geo) return;
    geoFor = 'search';
    $('#pres').innerHTML = `<p class="empty">${t('Recherche…')}</p>`;
    Geo.search(q);
  };
  const adresse = (p, card) => {
    if (!window.Geo) return;
    geoFor = p.id;
    card.querySelector('small').textContent = t('Recherche…');
    Geo.reverse(p.lat, p.lon);
  };
  // Un appui sur un point ouvre ses actions.
  document.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => {
    const p = points().find(x => x.id === b.dataset.pt), card = b.closest('.prow2');
    if (!p) return;
    actionSheet(p.name, [[t('Aller§guidage'), 'route', () => { location.hash = `#/aller?pt=${p.id}`; }], [t('Voir sur la carte'), 'map', () => { location.hash = `#/map?lat=${p.lat}&lon=${p.lon}&n=${encodeURIComponent(p.name)}`; }],
      ...(p.addr ? [] : [[t('Chercher l’adresse'), 'pin', () => adresse(p, card)]]), [t('Modifier'), 'edit', () => modifier(p, card)],
      [t('Supprimer'), 'trash', () => uiConfirm(t('Supprimer ce point ?'), p.name, t('Supprimer'), () => { store.set('points', points().filter(x => x.id !== p.id)); renderPoints(); }), 'del']]);
  });
  // Modifier un point : nom et coordonnées, à la place de sa ligne.
  const modifier = (p, card) => {
    card.innerHTML = `<form class="todo-add"><input id="pen" placeholder="${t('Nom')}" value="${escapeHtml(p.name)}"><input id="pec" placeholder="${t('Coordonnées')}" inputmode="decimal" value="${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}">
      <div class="todo-row"><button class="btn solid">${t('Enregistrer')}</button><button class="btn" type="button" id="pex">${t('Annuler')}</button></div><p class="wx-err" id="pee" hidden>${t('Coordonnées non reconnues')}</p></form>`;
    $('#pex').onclick = renderPoints;
    card.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const c = parseCoords($('#pec').value);
      if (!c) { $('#pee').hidden = false; return; }
      const moved = distM(c, p) > 5;
      store.set('points', points().map(x => x.id === p.id ? { ...x, name: $('#pen').value.trim() || x.name, lat: c.lat, lon: c.lon, addr: moved ? '' : x.addr } : x));
      renderPoints();
    };
    $('#pen').focus();
  };
  onFixSet(s => { if (s.lat != null) lastFixSet({ lat: s.lat, lon: s.lon }); });
  if (window.Offline) Offline.start();
}
window.renderPoints = renderPoints; // page ouverte par app.js (TOOLS), et app-navigation.js
