// ----- Page Carburants -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Stations, prix et choix du carburant restent dans app-mesures.js, communs avec la Veille nationale.
function renderFuel(tab) {
  const data = store.get('carbuPrix', null), from = dataPos();
  const fuel = fuelChosen(), favs = fuelFavs();
  const now = Date.now();
  let list = fuelStations(from);
  const price = x => x.r[fuel[1]] || 0;
  const usable = x => fuelOk(x, fuel);
  // État local : stations à moins de 15 km qui vendent ce carburant, et combien n'en ont plus ; couleur du niveau de l'Observatoire.
  const around = list.filter(x => x.d <= 15000 && (price(x) > 0 || fuelOut(x, fuel))), without = around.filter(x => fuelOut(x, fuel)).length;
  const obs = store.get('obs', null), lv = obs ? (obsLevels(obs).carbu || [null])[0] : null;
  const state = around.length ? `<a class="alert ${lvlClass(lv)}" href="#/observatoire?d=carbu">${icon('fuel')}<span>${lv == null ? '' : `<b>${lvlText(lv)}</b>`}<small>${t('{n} station sur {total} sans {quoi} autour de moi|{n} stations sur {total} sans {quoi} autour de moi', { n: without, total: around.length, quoi: fuel[0] === 'Gazole' ? t('gazole') : fuel[0] })}</small></span></a>` : '';
  // Listes courtes : les 10 plus proches ; les 10 moins chères à moins de 15 km (30 km s'il y en a moins de 3).
  if (tab === 'prix') {
    const ok = list.filter(usable), near = ok.filter(x => x.d <= 15000);
    list = (near.length >= 3 ? near : ok).sort((a, b) => price(a) - price(b) || a.d - b.d).slice(0, 10);
  }
  else list = (tab === 'fav' ? list.filter(x => favs.includes(x.id)) : list).sort((a, b) => a.d - b.d).slice(0, tab === 'fav' ? 999 : 10)
    // Parmi celles affichées, les stations en rupture de ce carburant passent à la fin.
    .sort((a, b) => fuelOut(a, fuel) - fuelOut(b, fuel));
  const row = (x, i) => {
    const when = x.r[fuel[2]] ? new Date(x.r[fuel[2]]).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }) : '';
    const out = x.r[9] ? t('Rupture : {quoi}', { quoi: carbuNom(x.r[9].replace(/;/g, ', ')) }) : '';
    return `<div class="prow2"><button class="prow place" data-i="${i}"><span><b>${escapeHtml(x.name)}</b><small>${escapeHtml([x.r[8], x.r[7]].filter(Boolean).join(', '))}</small>
      ${out || when ? `<small>${escapeHtml([out, when ? t('{quoi} : prix du {date}', { quoi: carbuNom(fuel[0]), date: when }) : ''].filter(Boolean).join(' · '))}</small>` : ''}</span>
      <span class="pd">${fuelOut(x, fuel) ? `<b class="rupt">${t('Rupture')}</b>` : `<b>${price(x) ? `${fuelDot(fuel[0])}${num(price(x), 3)} €` : '—'}</b>`}<small>${fmtDist(x.d)} ${dDir(from, x)}</small></span></button>
      <button class="pmap pfav" data-fav="${x.id}" aria-label="${favs.includes(x.id) ? t('Retirer des favorites') : t('Ajouter aux favorites')}">${icon(favs.includes(x.id) ? 'star-on' : 'star')}</button></div>`;
  };
  renderPage(t('Carburants'), `<div class="notes fuel">${state}
    <div class="fuel-h"><h2 class="wx-h">${t('Mon carburant')}</h2>${dataButton('carburants', data, t('Télécharger les prix'))}</div>
    <div class="seg">${FUELS.map(([l], i) => `<button class="${FUELS[i] === fuel ? 'on' : ''}" data-fuel="${i}">${fuelDot(l)}${carbuNom(l)}</button>`).join('')}</div>
    ${list.length ? `<div class="plist places pfuel">${list.map(row).join('')}</div>` : empty(!data ? t('Aucun prix téléchargé. Actualisez quand vous avez internet.') : tab === 'fav' ? t('Aucune station favorite. Touchez l’étoile d’une station pour l’ajouter.') : t('Aucune station ne vend ce carburant près de vous. Essayez un autre carburant.'))}
    ${data ? `<p class="attrib">${dataWhen(data.at)} · ${t('À vol d\x27oiseau')} · prix-carburants.gouv.fr</p>` : ''}</div>`);
  dataBind(fuelDownload);
  document.querySelectorAll('[data-fuel]').forEach(b => b.onclick = () => { store.set('carbuFuel', +b.dataset.fuel); renderFuel(tab); });
  document.querySelectorAll('.prow2 .place').forEach(b => b.onclick = () => { const x = list[+b.dataset.i]; goToward(x.name, x.lat, x.lon); });
  document.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => {
    const f = fuelFavs(), id = b.dataset.fav;
    store.set('carbuFav', f.includes(id) ? f.filter(x => x !== id) : [...f, id]);
    if (tab === 'fav') renderFuel(tab); else { b.innerHTML = icon(f.includes(id) ? 'star' : 'star-on'); b.setAttribute('aria-label', f.includes(id) ? t('Ajouter aux favorites') : t('Retirer des favorites')); }
  });
  mapFix(() => { if (location.hash.startsWith('#/carburants')) renderFuel(tab); });
}
window.renderFuel = renderFuel; // pages ouvertes par app.js (TOOLS)
