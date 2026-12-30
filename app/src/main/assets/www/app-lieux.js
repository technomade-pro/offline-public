// ----- Page Lieux d'une catégorie -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Catégories, téléchargement et recherche des lieux restent dans donnees.js, communs avec l'accueil et la carte.
function renderResources() {
  dataToast('ressources', t('Eau non traitée : à rendre potable'));
  dataPts = [];
  const s = store.get('res', null);
  const from = lastFix || (s ? { lat: s.lat, lon: s.lon, center: true } : null);
  const cat = new URLSearchParams(location.hash.split('?')[1] || '').get('c');
  let html = dataButton('ressources', s, t('Télécharger les ressources autour de moi'));
  if (cat && from) {
    const list = resNearby(cat, from);
    html = (s ? '' : html) + (list.length ? `<div class="plist places">${list.slice(0, 60).map(x => dataRow(x, from, x.sub)).join('')}</div>`
      + `<p class="attrib">${from.center ? `${t('Distances depuis le point téléchargé')} · ` : ''}${t('À vol d\x27oiseau')} · ${cat === 'Station-service en rupture' ? 'prix-carburants.gouv.fr' : t('© contributeurs OpenStreetMap, ODbL')}</p>`
      + dataComaps(cat, list.slice(0, 200)) : `<p class="empty">${t('Aucun résultat')}</p>`);
    renderPage(t(cat), `<div class="notes">${html}</div>`);
    dataComapsBind(cat, list.slice(0, 200));
  } else if (s && from) {
    const row = g => ([label]) => {
      const n = resNearby(label, from);
      return `<a class="prow" href="#/ressources?c=${encodeURIComponent(label)}">${pic(LIEU_T[label] || LIEU_IC[g])}<span>${t(label)}${n.length && n[0].name !== t(label) ? `<small>${escapeHtml(n[0].name)}</small>` : ''}</span>
        <small>${n.length ? `${n[0].d < 30 ? t('Ici') : `${fmtDist(n[0].d)} ${dDir(from, n[0])}`}` : t('Aucun')}</small><i class="chev" aria-hidden="true">${CHEV}</i></a>`;
    };
    html += `<p class="attrib">OpenStreetMap · ${dataWhen(s.at)} · ${t('5 à 15 km')}${from.center ? ` · ${t('distances depuis le point téléchargé')}` : ''}</p>`
      + RES_CATS.map(([g, items]) => groupFold('res:' + g, t(g), `<div class="plist">${items.map(row(g)).join('')}</div>`)).join('');
    renderPage(t('Lieux'), `<div class="notes">${html}</div>`);
  } else {
    renderPage(t(cat || 'Lieux'), `<div class="notes">${html}</div>`);
  }
  dataRows();
  dataBind(resDownload);
  mapFix(() => { if (location.hash.startsWith('#/ressources')) renderResources(); });
}
window.renderResources = renderResources; // page ouverte par app.js (TOOLS)
