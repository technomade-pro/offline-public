// ----- Capteurs : sonomètre, luxmètre, veille sonore (Mesures.java) -----
// Niveaux sonores : repères d'usage courant ; durée sans protection d'après le Code du travail (85 dB(A) sur 8 heures)
// et la règle des 3 dB (3 dB de plus : durée divisée par deux). Valeurs indicatives : le micro n'est pas étalonné.
const SOUND_LEVELS = [[30, t('Très calme')], [50, t('Calme')], [65, t('Conversation')], [80, t('Bruyant')], [85, t('Fatigant')], [100, t('Dangereux pour l\x27audition')], [120, t('Très dangereux')], [999, t('Seuil de douleur')]];
const soundLabel = db => SOUND_LEVELS.find(([m]) => db < m)[1];
function soundSafe(db) {
  if (db < 80) return t('Sans limite');
  if (db < 85) return t('Plus de 8 h');
  const min = 480 / Math.pow(2, (db - 85) / 3);
  return min >= 60 ? `${num(min / 60, min >= 120 ? 0 : 1)} h` : min >= 1 ? `${Math.round(min)} min` : t('Moins d\x27une minute');
}
// Démarre la mesure du son ; demande l'autorisation du micro s'il le faut, puis relance la page.
function soundStart(again) {
  const dire = txt => { const e = $('#sstate'); if (e) { e.textContent = txt; e.hidden = false; } };
  if (!window.Mesures) { dire(t('Micro indisponible')); return false; }
  const r = Mesures.sound(true);
  if (r === 'ask') window.onMicPermission = ok => { if (ok) again(); else dire(t('Micro non autorisé')); };
  return r === 'ok';
}
// Sonomètre et veille sonore (même page, même micro). Veille : alarme (vibration et bip) quand le bruit dépasse le seuil.
function renderSound() {
  let thr = store.get('watchThr', 60), watchOn = false, log = [];
  renderPage(t('Sonomètre'), `<div class="tool son">
    <div class="ucard son-m">${uiRing({ r: 86, w: 28, value: '—', sub: 'dB' })}</div>
    <div class="ustats n3">${uiStat(t('Max'), '—', { id: 'smax' })}${uiStat(t('Moyenne'), '—', { id: 'savg' })}${uiStat(t('Seuil'), '85 dB', { note: t('protection') })}</div>
    <div class="actions"><button class="btn solid" id="spause"></button><button class="btn" id="sreset">${icon('sync')}${t('Remettre à zéro')}</button></div>
    <h2 class="wx-h">${t('Exposition et veille')}</h2>
    <div class="plist"><div class="prow">${pic('speed')}<span>${t('Durée sans protection')}<small>${t('Au niveau moyen mesuré')}</small></span><b class="rv" id="ssafe">—</b></div>
      ${switchRow({ title: t('Veille sonore'), sub: t('Alarme au-dessus du seuil'), ic: 'bell', id: 'wgo' })}
      <div class="son-thr" role="group" aria-label="${t('Seuil de la veille')}">${[50, 60, 70, 80].map(v => chip(`${v} dB`, { on: v === thr, data: { thr: v } })).join('')}</div></div>
    <div class="plist" id="wlog" hidden></div>
    <p class="attrib">${t('Mesure indicative')}</p></div>`);
  const ring = $('.son .uring'), arc = ring.querySelector('.v'), tour = 2 * Math.PI * 86;
  ring.querySelector('b').id = 'sdb';
  ring.querySelector('div').insertAdjacentHTML('beforeend', '<i class="son-n" id="sstate" hidden></i>');
  const etat = txt => { $('#sstate').textContent = txt; $('#sstate').hidden = !txt; };
  let max = 0, sum = 0, n = 0, sm = null, over = 0, quiet = 0, pause = false;
  // La pause coupe le micro : impossible pendant la veille, qui sinon s'arrêterait sans prévenir.
  const boutonPause = () => {
    $('#spause').innerHTML = `${icon(pause ? 'play' : 'pause')}${pause ? t('Reprendre') : t('Pause')}`;
    $('#spause').disabled = watchOn;
  };
  const reprendre = () => { pause = false; boutonPause(); return soundStart(renderSound); };
  boutonPause();
  $('#spause').onclick = () => {
    if (watchOn) return;
    if (pause) { reprendre(); return; }
    pause = true;
    if (window.Mesures) Mesures.sound(false);
    boutonPause();
  };
  // Remise à zéro visible tout de suite (avant, l'écran gardait les anciennes valeurs jusqu'à la mesure suivante).
  $('#sreset').onclick = () => {
    max = 0; sum = 0; n = 0;
    ['#smax', '#savg', '#ssafe'].forEach(s => { $(s).textContent = '—'; });
    announce(t('Remis à zéro'));
  };
  document.querySelectorAll('[data-thr]').forEach(b => b.onclick = () => {
    thr = +b.dataset.thr; store.set('watchThr', thr);
    document.querySelectorAll('[data-thr]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
  });
  // L'écran reste allumé pendant la veille : elle s'arrête en quittant la page.
  $('#wgo').onclick = () => {
    if (!watchOn && pause && !reprendre()) return;
    watchOn = !watchOn; over = 0;
    switchSet($('#wgo'), watchOn);
    boutonPause();
    if (window.Device) Device.keepAwake(watchOn);
  };
  window.onSound = db => {
    if (!$('#sdb') || pause) return;
    if (db == null) { etat(t('Micro indisponible')); return; }
    sm = sm == null ? db : sm * 0.6 + db * 0.4;
    max = Math.max(max, db); sum += Math.pow(10, db / 10); n++;
    const avg = 10 * Math.log10(sum / n);
    $('#sdb').textContent = Math.round(sm);
    etat(soundLabel(sm));
    arc.style.opacity = sm > 0 ? 1 : 0;
    arc.setAttribute('stroke-dasharray', `${Math.max(0, Math.min(1, sm / 100)) * tour} ${tour}`);
    ring.classList.toggle('fort', sm >= 85);
    $('#smax').textContent = `${Math.round(max)} dB`;
    $('#savg').textContent = `${Math.round(avg)} dB`;
    $('#ssafe').textContent = soundSafe(avg);
    if (!watchOn || Date.now() < quiet) return;
    // Deux mesures de suite au-dessus du seuil (0,4 seconde), puis 5 secondes sans nouvelle alarme.
    over = db >= thr ? over + 1 : 0;
    if (over < 2) return;
    over = 0; quiet = Date.now() + 5000;
    log = [[Date.now(), db], ...log].slice(0, 20);
    Mesures.alarm();
    $('#wlog').hidden = false;
    $('#wlog').innerHTML = log.map(([at, d]) => `<div class="prow"><span>${fmtTime(new Date(at))}</span><small>${Math.round(d)} dB</small></div>`).join('');
  };
  soundStart(renderSound);
}
const LUX_LEVELS = [[1, t('Nuit')], [50, t('Pénombre')], [500, t('Intérieur éclairé')], [2000, t('Très éclairé, ou ciel très sombre')], [20000, t('Jour, ciel couvert')], [50000, t('Plein jour')], [1e9, t('Plein soleil')]];
const fmtLux = v => v >= 10000 ? `${Math.round(v / 1000)}${LANGUE === 'en' ? ',' : ' '}000` : `${Math.round(v)}`;
function renderLux() {
  renderPage(t('Luxmètre'), `<div class="tool">${meter('luxm', 'lux', 'lux', 'lstate')}
    <div class="ustats">${uiStat(t('Maximum'), '—', { id: 'lmax' })}${uiStat(t('Par rapport au maximum'), '—', { id: 'lpct' })}</div>
    <div class="actions"><button class="btn" id="lreset">${icon('sync')}${t('Remettre à zéro')}</button></div></div>`);
  let max = 0, last = null;
  // Le capteur ne donne une valeur que quand la lumière change : la remise à zéro repart de la dernière valeur lue
  // et met l'écran à jour tout de suite.
  $('#lreset').onclick = () => { max = 0; if (last != null) window.onLux(last); else { $('#lmax').textContent = '—'; $('#lpct').textContent = '—'; } announce(t('Remis à zéro')); };
  window.onLux = v => {
    if (!$('#lux')) return;
    last = v;
    max = Math.max(max, v);
    $('#lux').textContent = fmtLux(v);
    meterSet('luxm', Math.log10(v + 1) / 5);
    $('#lstate').textContent = LUX_LEVELS.find(([m]) => v < m)[1];
    $('#lmax').textContent = `${fmtLux(max)} lux`;
    $('#lpct').textContent = max ? t('{n} %', { n: Math.round(v / max * 100) }) : '—';
  };
  if (!window.Mesures || !Mesures.light(true)) $('#lstate').textContent = t('Capteur de luminosité indisponible');
}
// ----- Carburants : stations autour de moi, prix du flux du ministère (carbuPrix, donnees.js) -----
// Une ligne : [lat, lon, gazole, E10, SP95, SP98, id, ville, adresse, ruptures, date gazole, date E10, date SP95, date SP98].
const FUELS = [['Gazole', 2, 10], ['E10', 3, 11], ['SP95', 4, 12], ['SP98', 5, 13]];
// Code couleur des carburants (2.0), comme les pistolets à la pompe : gazole jaune, essences en verts (style.css, --fuel-*).
// Nom affiché d'un carburant, ou d'une liste ; « Gazole », enregistré et comparé, reste en français dans les données.
const carbuNom = l => l.replace(/Gazole/g, () => t('Gazole'));
const FUEL_KEYS = { Gazole: 'gz', E10: 'e10', SP95: 'sp95', SP98: 'sp98' };
const fuelDot = l => `<i class="fdot f-${FUEL_KEYS[l] || 'gz'}" aria-hidden="true"></i>`;
const FUEL_MAX_AGE = 15 * 864e5;
const fuelFavs = () => store.get('carbuFav', []);
function fuelDownload() {
  const from = dataPos();
  if (!from || DATA_BUSY.carburants) return false;
  DATA_BUSY.carburants = true;
  dataFetch('carburants', [['o_carbu.csv', CARBU_URL]], r => {
    const ok = dataOk(r, 'o_carbu.csv');
    if (ok) carbuNear(from);
    dataDone('carburants', ok, ok ? t('À jour') : t('Pas de connexion'));
  });
  return true;
}
// Stations du dernier téléchargement, avec leur nom (OpenStreetMap si la station y est, sinon la ville) et leur distance.
function fuelStations(from) {
  const data = store.get('carbuPrix', null);
  if (!data || !from) return [];
  const osm = nearby('amenity=fuel', from);
  return data.list.map(r => {
    const o = osm.find(x => distM(x, { lat: r[0], lon: r[1] }) < 150);
    return { r, lat: r[0], lon: r[1], d: distM(from, { lat: r[0], lon: r[1] }), id: String(r[6]), name: (o && (o.brand || o.name)) || r[7] || t('Station-service') };
  });
}
const fuelChosen = () => FUELS[store.get('carbuFuel', 0)];
const fuelOut = (x, fuel) => (x.r[9] || '').includes(fuel[0]);
const fuelOk = (x, fuel) => x.r[fuel[1]] > 0 && !fuelOut(x, fuel) && Date.now() - (x.r[fuel[2]] || 0) <= FUEL_MAX_AGE;
// La plus proche et la moins chère qui ont le carburant choisi, à moins de 15 km (Observatoire).
function fuelBest(from) {
  const fuel = fuelChosen(), ok = fuelStations(from).filter(x => x.d <= 15000 && fuelOk(x, fuel));
  return { fuel, near: ok.slice().sort((a, b) => a.d - b.d)[0], cheap: ok.slice().sort((a, b) => a.r[fuel[1]] - b.r[fuel[1]] || a.d - b.d)[0] };
}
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

// Petit message temporaire en haut de l'écran (2.59). fait : quelque chose vient de réussir, une coche verte le dit ;
// jamais pour une panne, un refus ou une simple information.
function toast(text, fait = false) {
  if (toutMuet) return;
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const el = document.createElement('div');
  el.className = `toast${fait ? ' fait' : ''}`;
  el.innerHTML = `${fait ? icon('ok') : ''}<span>${uiEsc(text)}</span>`;
  document.body.append(el);
  announce(text);
  setTimeout(() => el.classList.add('out'), 5500);
  setTimeout(() => el.remove(), 6000);
}

