// ---------- Pages Météo et Météo du trajet ----------
// Module (type="module" dans index.html), comme app-carnet.js et stock.js : noms privés, sauf ceux posés sur window à la fin ; ni
// import ni export, car il est aussi chargé en script classique à l'ancienne adresse.
// Hors du module, dans app-meteo.js : symboles, villes favorites, accueil, et réponses de Weather.java (onWeather, onWeatherMany),
// enregistrées même si ce fichier manque ; elles appellent ensuite meteoPage, meteoVilles ou meteoTrajet.
const wxBg = (code, sym) => /wx-moon/.test(sym) ? 'wb-nuit' : { soleil: 'wb-soleil', nuages: 'wb-nuages', brouillard: 'wb-nuages', pluie: 'wb-pluie', verglas: 'wb-pluie', neige: 'wb-neige', orage: 'wb-orage' }[WX_KIND(code)] || '';

let wxSel = '';
const cityRaw = id => { const c = store.get('wxc_' + id, null); return c ? JSON.stringify(c) : ''; };
function renderWeather() {
  const list = cities();
  if (wxSel && !list.some(c => c.id === wxSel)) wxSel = '';
  const sel = list.find(c => c.id === wxSel);
  const lieu = (id, title, sub, ic) => listRow({ title, sub, val: id === wxSel ? t('Affichée') : '', valCls: 'n-acc', data: { city: id }, chev: id !== wxSel, ic });
  renderPage(sel ? sel.name : t('Météo'), `<div id="wx"></div>${sel ? '' : '<div id="baro"></div>'}
    <h2 class="wx-h">${t('Autres lieux')}</h2>
    <div class="plist">${lieu('', t('Ma position'), '', 'pin')}${list.map(c => lieu(c.id, c.name, c.sub, 'l-community')).join('')}
      ${listRow({ title: t('Ajouter une ville'), data: { ville: 1 }, ic: 'plus' })}</div>
    <form class="todo-add" id="wxsearch" hidden><div class="todo-row"><input id="wxq" placeholder="${t('Nom de la ville')}" aria-label="${t('Nom de la ville')}" autocomplete="off"><button class="btn solid">${t('Chercher')}</button></div></form>
    <div id="wxplaces"></div>${sel ? `<button class="btn wide" id="wxdel">${t('Retirer des favoris')}</button>` : ''}
    <h2 class="wx-h">${t('Aller plus loin')}</h2>
    <div class="plist">${listRow({ title: t('Météo du trajet'), href: '#/trajet', ic: 'trajet' })}${listRow({ title: t('Éphéméride'), href: '#/soleil', ic: 'sun' })}
      ${listRow({ title: t('Vigilance météo'), href: '#/observatoire?d=meteo', ic: 'warn' })}</div>`);
  document.querySelectorAll('[data-city]').forEach(b => b.onclick = () => { if (wxSel === b.dataset.city) return; wxSel = b.dataset.city; renderWeather(); window.scrollTo(0, 0); });
  document.querySelector('[data-ville]').onclick = () => { $('#wxsearch').hidden = false; $('#wxq').focus(); };
  $('#wxsearch').onsubmit = e => {
    e.preventDefault();
    const q = $('#wxq').value.trim();
    if (!q || !window.Meteo) return;
    $('#wxplaces').innerHTML = `<p class="empty">${t('Recherche…')}</p>`;
    Meteo.places(q);
  };
  if (sel) armDelete($('#wxdel'), t('Retirer des favoris'), () => { store.set('cities', cities().filter(c => c.id !== sel.id)); wxSel = ''; renderWeather(); });
  drawWeather(sel ? cityRaw(sel.id) : (window.Meteo ? Meteo.load() : ''));
  if (!sel) drawBaro();
}
// Résultats de la recherche de ville : un appui l'ajoute aux favoris et télécharge ses prévisions.
const placeSub = p => [p.admin1, p.country].filter(Boolean).join(', ');
let placeHandler = null;
window.onPlaces = r => {
  if (placeHandler) return placeHandler(r);
  const box = $('#wxplaces');
  if (!box) return;
  if (r.error) { box.innerHTML = `<p class="wx-err">${t('Pas de connexion')}</p>`; return; }
  const res = r.results || [];
  box.innerHTML = res.length ? res.map((p, i) => `<button class="todo ev" data-p="${i}"><span><b>${escapeHtml(p.name)}</b><small>${escapeHtml(placeSub(p))}</small></span></button>`).join('')
    : `<p class="empty">${t('Aucune ville trouvée')}</p>`;
  box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
    const p = res[+b.dataset.p], id = String(p.id);
    if (!cities().some(c => c.id === id)) store.set('cities', [...cities(), { id, name: p.name, sub: placeSub(p), lat: p.latitude, lon: p.longitude }]);
    wxSel = id;
    weatherBusySet(true);
    renderWeather();
    window.scrollTo(0, 0);
    Meteo.many('city:' + id, String(p.latitude), String(p.longitude));
  });
};
// Prévisions d'une ou de plusieurs villes, déjà enregistrées par onWeatherMany.
function villesRecues(r) {
  if (location.hash.startsWith('#/meteo') && $('#wx')) {
    const sel = cities().find(c => c.id === wxSel);
    drawWeather(sel ? cityRaw(sel.id) : Meteo.load(), r.error && (sel ? r.key !== 'cities' : false) ? 'reseau' : undefined);
  }
}

function drawWeather(raw, error) {
  const box = $('#wx');
  if (!box) return;
  // Prévision gardée abîmée ou incomplète (enregistrée avant la vérification) : un message et le bouton, jamais une page vide.
  let w = null;
  try { w = raw ? JSON.parse(raw) : null; } catch { /* illisible : dit plus bas */ }
  if (!w || !previsionOk(w.data)) w = null;
  const abimee = raw && !w ? t('Prévisions illisibles. Téléchargez-les à nouveau.') : '';
  const btn = `<button class="btn${w ? '' : ' solid'}" id="wxget"${weatherBusy ? ' disabled' : ''}>${weatherBusy ? t('Téléchargement…') : w ? t('Actualiser') : t('Télécharger les prévisions')}</button>`;
  const err = error === 'position' ? t('Position inconnue') : error === 'reseau' ? t('Pas de connexion') : '';
  let html = '';
  if (w) {
    const d = w.data, now = Date.now();
    const at = new Date(w.at);
    const h = d.hourly.time.map((x, i) => ({ at: new Date(x), i })).filter(x => x.at.getTime() > now - 3600000);
    const mc = meteoChange(d, now);
    if (mc) html += `<div class="alert ${mc.warn ? 'lvl-1' : 'lvl-i'} wx-chg${mc.ic === 'wx-sun' ? ' beau' : ''}">${icon(mc.ic)}<span><b>${mc.txt}</b>${mc.sub ? `<small>${mc.sub}</small>` : ''}</span></div>`;
    if (h.length) {
      const c = h[0].i;
      const label = wmo(d.hourly.weather_code[c])[0], sym = wsym(d.hourly.weather_code[c], h[0].at, d.latitude, d.longitude);
      // Ressenti et vent : absents des prévisions gardées avant la 2.59 (ou incomplètes), la mention est alors omise.
      const res = (d.hourly.apparent_temperature || [])[c], vent = (d.hourly.wind_speed_10m || [])[c];
      html += `<div class="wx-now ${wxBg(d.hourly.weather_code[c], sym)}"><span class="sym">${sym}</span>
        <div><b class="${tcls(d.hourly.temperature_2m[c])}">${r0(d.hourly.temperature_2m[c])}°</b><span>${label}${res == null ? '' : ` · ${t('ressenti\u00a0{n}°', { n: r0(res) })}`}</span>${vent == null ? '' : `<span>${t('Vent {v} km/h', { v: r0(vent) })}</span>`}</div>${wxSel ? '' : '<div class="b-arc" id="wxbaro" hidden></div>'}</div>`;
      html += '<div class="wx-hours">' + h.slice(0, 24).map(({ at: hr, i }) => { const s = wsym(d.hourly.weather_code[i], hr, d.latitude, d.longitude); return `<div class="${wxBg(d.hourly.weather_code[i], s)}"><span>${LANGUE === 'en' ? t('{h} h', { h: hr.getHours() }) : `${hr.getHours()} h`}</span>
        <span class="sym">${s}</span><b class="${tcls(d.hourly.temperature_2m[i])}">${r0(d.hourly.temperature_2m[i])}°</b>
        <small>${(d.hourly.precipitation_probability || [])[i] ? t('{n} %', { n: d.hourly.precipitation_probability[i] }) : ''}</small></div>`; }).join('') + '</div>';
    }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = d.daily.time.map((x, i) => ({ jo: new Date(x + 'T00:00'), i })).filter(x => x.jo >= today);
    html += '<div class="wx-days">' + days.map(({ jo, i }) => {
      const dd = d.daily;
      const n = Math.round((jo - today) / 864e5), jour = jo.toLocaleDateString(LOCALE, { weekday: 'long' });
      const mm = (dd.precipitation_sum || [])[i] >= 0.1 ? `, ${num(dd.precipitation_sum[i], 1)} mm` : '';
      return `<div class="wx-j"><span class="sym">${icon(wmo(dd.weather_code[i])[1])}</span><b>${n === 0 ? t('Aujourd’hui') : n === 1 ? t('Demain') : jour[0].toUpperCase() + jour.slice(1)}</b>
        <small>${wmo(dd.weather_code[i])[0]}${mm} · ${t('vent {v}, rafales {r} km/h', { v: r0((dd.wind_speed_10m_max || [])[i]), r: r0((dd.wind_gusts_10m_max || [])[i]) })}</small>
        <span class="tt"><span class="${tcls(dd.temperature_2m_min[i])}">${r0(dd.temperature_2m_min[i])}°</span> / <span class="${tcls(dd.temperature_2m_max[i])}">${r0(dd.temperature_2m_max[i])}°</span></span></div>`;
    }).join('') + '</div>';
    if (!days.length) html += `<p class="empty">${t('Prévisions expirées')}</p>`;
    html += `<p class="attrib">${t('Prévisions du {date} à {heure}', { date: at.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' }), heure: at.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' }) })}
      · ${num(d.latitude, 2)}, ${num(d.longitude, 2)} · Open-Meteo · CC BY 4.0</p>`;
  }
  if (abimee) html += `<p class="wx-err">${abimee}</p>`;
  box.innerHTML = html + `<div class="actions">${btn}</div>${err ? `<p class="wx-err">${err}</p>` : ''}`;
  if (!wxSel && $('#wxbaro')) drawBaro();
  $('#wxget').onclick = () => {
    if (!window.Meteo) return;
    weatherBusySet(true);
    drawWeather(raw);
    const sel = cities().find(c => c.id === wxSel);
    if (sel) { Meteo.many('city:' + sel.id, String(sel.lat), String(sel.lon)); return; }
    Meteo.refresh();
    // Les villes favorites sont actualisées en même temps, en une demande.
    const cs = cities();
    if (cs.length) Meteo.many('cities', cs.map(c => c.lat).join(','), cs.map(c => c.lon).join(','));
  };
}
// Prévisions de ma position, ou leur échec.
const positionRecue = res => drawWeather(res.error ? (window.Meteo ? Meteo.load() : '') : JSON.stringify(res), res.error);

// ----- Météo d'un trajet -----
// Points tous les N km, en ligne droite de A à B ou le long d'une trace ; météo à l'heure de passage
// estimée d'après l'allure et l'heure de départ.
// [clé, libellé, km/h, écart de départ en km] ; l'écart entre deux points se règle ensuite au curseur, de 1 à 30 km
// (2.0.12) ; changer d'allure remet le curseur à l'écart de cette allure.
const SPEEDS = [['pied', t('À pied'), 4, 1], ['velo', t('Vélo'), 15, 5], ['auto', t('Voiture'), 70, 20]];
let trip = { kind: 'ab', from: 'pos', to: '', trace: '', rev: false, step: 1, mode: 'pied', later: false, depart: '' };
let routeData = null;
function routePlaces() {
  const own = ownForecast();
  return [
    ...(lastFix ? [['pos', t('Ma position'), lastFix.lat, lastFix.lon]] : own ? [['pos', t('Ma position (dernière météo)'), own.latitude, own.longitude]] : []),
    ...points().map(p => ['pt:' + p.id, p.name, p.lat, p.lon]),
    ...cities().map(c => ['city:' + c.id, c.name, c.lat, c.lon]),
  ];
}
function routeSamples() {
  let step = trip.step * 1000;
  if (trip.kind === 'trace' && trip.trace) {
    let segs = parseTrack(window.Track ? Track.points(trip.trace) : '');
    if (trip.rev) segs = segs.map(x => [...x].reverse()).reverse();
    const long = segs.reduce((a, x) => a + x.reduce((u, p, i) => i ? u + distM(x[i - 1], p) : u, 0), 0);
    if (long / step > 50) step = long / 50;
    const out = []; let cum = 0, next = 0;
    segs.forEach(s => s.forEach((p, i) => {
      if (i) cum += distM(s[i - 1], p);
      if (cum >= next) { out.push({ lat: p.lat, lon: p.lon, cum }); next += step; }
    }));
    const last = segs.flat().pop();
    if (last && out.length && cum - out[out.length - 1].cum > 200) out.push({ lat: last.lat, lon: last.lon, cum });
    return out;
  }
  const pl = routePlaces(), a = pl.find(p => p[0] === trip.from), b = pl.find(p => p[0] === trip.to);
  if (!a || !b) return [];
  const A = { lat: a[2], lon: a[3] }, B = { lat: b[2], lon: b[3] }, total = distM(A, B);
  if (total / step > 50) step = total / 50;
  const n = Math.max(1, Math.ceil(total / step)), out = [];
  for (let i = 0; i <= n; i++) {
    const f = Math.min(1, (i * step) / total || 0);
    out.push({ lat: A.lat + (B.lat - A.lat) * f, lon: A.lon + (B.lon - A.lon) * f, cum: total * f });
    if (f >= 1) break;
  }
  return out;
}
// Écran du trajet (2.0.10) : sur un seul écran, deux rangées de puces et un ou deux choix ; lieux et traces se
// choisissent dans une feuille, avec la recherche de ville. Les résultats s'affichent dessous.
function renderRoute() {
  const pl = routePlaces(), tr = traces();
  if (!pl.some(p => p[0] === trip.from)) trip.from = pl.length ? pl[0][0] : '';
  if (trip.kind === 'trace' && !tr.some(x => x.id === trip.trace)) trip.trace = tr.length ? tr[0].id : '';
  const nom = k => (pl.find(p => p[0] === k) || [])[1] || '';
  const suivie = tr.find(x => x.id === trip.trace);
  if (!trip.depart) { const d = new Date(Date.now() + 60 * 60000); d.setMinutes(0, 0, 0); trip.depart = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
  const choix = (titre, cle, liste) => uiSeg(titre, liste, String(trip[cle]), 'trip-' + cle);
  renderPage(t('Météo du trajet'), `<div class="notes settings route">
    ${choix(t('Trajet'), 'kind', [['ab', t('D’un lieu à un autre')], ['trace', t('Le long d’une trace')]])}
    <div class="plist">${trip.kind === 'ab'
      ? listRow({ title: nom(trip.from) || t('Choisir'), sub: t('Départ'), data: { tp: 'from' }, ic: 'pin' }) + listRow({ title: nom(trip.to) || t('Choisir un point ou une ville'), sub: t('Arrivée'), data: { tp: 'to' }, ic: 'arrow' })
      : listRow({ title: suivie ? traceName(suivie) : t('Aucune trace enregistrée'), sub: t('Trace'), data: tr.length ? { tt: 1 } : undefined, ic: 'route' })}</div>
    ${trip.kind === 'trace' ? `<div class="route-l"><h2 class="set-h">${t('Sens')}</h2>${choix(t('Sens'), 'rev', [['false', t('Aller')], ['true', t('À l’envers')]])}</div>` : ''}
    <div class="route-l"><h2 class="set-h">${t('Allure')}</h2>${choix(t('Allure'), 'mode', SPEEDS)}</div>
    <div class="route-l route-km"><h2 class="set-h">${t('Écart')}</h2><input id="rkm" type="range" min="1" max="30" step="1" value="${trip.step}" aria-label="${t('Écart entre deux points, en km')}"><output id="rkmv">${trip.step} km</output></div>
    <div class="route-l"><h2 class="set-h">${t('Départ')}</h2>${choix(t('Départ'), 'later', [['false', t('Maintenant')], ['true', t('Plus tard')]])}</div>
    ${trip.later ? `<input id="rdep" class="route-dep" type="datetime-local" value="${trip.depart}" aria-label="${t('Heure de départ')}">` : ''}
    <button class="btn solid wide" id="rgo">${t('Calculer')}</button>
    <p class="wx-err" id="rerr" hidden></p>
    <div id="rout"></div></div>`);
  ['kind', 'rev', 'mode', 'later'].forEach(k => document.querySelectorAll(`[data-trip-${k}]`).forEach(c => c.onclick = () => {
    const v = c.getAttribute('data-trip-' + k);
    trip[k] = k === 'rev' || k === 'later' ? v === 'true' : v;
    if (k === 'mode') trip.step = SPEEDS.find(x => x[0] === v)[3];
    renderRoute();
  }));
  $('#rkm').oninput = () => { trip.step = +$('#rkm').value; $('#rkmv').textContent = trip.step + ' km'; };
  if ($('#rdep')) $('#rdep').onchange = () => { trip.depart = $('#rdep').value; };
  document.querySelectorAll('[data-tp]').forEach(r => r.onclick = () => routePick(r.dataset.tp));
  const tt = document.querySelector('[data-tt]');
  if (tt) tt.onclick = routePickTrace;
  $('#rgo').onclick = () => {
    const sm = routeSamples();
    const err = msg => { $('#rerr').textContent = msg; $('#rerr').hidden = false; };
    if (sm.length < 2) return err(trip.kind === 'trace' ? t('Trace trop courte') : t('Choisissez un départ et une arrivée'));
    if (!window.Meteo) return;
    $('#rerr').hidden = true;
    $('#rgo').disabled = true; $('#rgo').textContent = t('Téléchargement…');
    routeData = sm;
    Meteo.many('route', sm.map(p => p.lat.toFixed(4)).join(','), sm.map(p => p.lon.toFixed(4)).join(','));
  };
  onFixSet(f => { if (f.lat != null) lastFixSet({ lat: f.lat, lon: f.lon }); });
  if (window.Offline && !lastFix) Offline.start();
}
// Feuille de choix d'un lieu (départ ou arrivée) : recherche de ville, puis Ma position, Mes points, villes favorites.
function routePick(cible) {
  const pl = routePlaces();
  const box = document.createElement('div');
  box.className = 'modal sheet';
  const ligne = ([k, l]) => listRow({ title: l, data: { pk: k } });
  const groupe = (titre, f) => { const l = pl.filter(p => f(p[0])); return l.length ? `<h3 class="sheet-h">${titre}</h3><div class="plist">${l.map(ligne).join('')}</div>` : ''; };
  box.innerHTML = `<div class="modal-card"><h2>${cible === 'from' ? t('Départ') : t('Arrivée')}</h2>
    <form class="todo-add" id="rsearch"><div class="todo-row"><input id="rq" type="search" placeholder="${t('Rechercher une ville')}" autocomplete="off"><button class="btn">${t('Chercher')}</button></div></form>
    <div id="rplaces"></div>
    ${groupe(t('Ma position'), k => k === 'pos')}${groupe(t('Mes points'), k => k.startsWith('pt:'))}${groupe(t('Villes favorites'), k => k.startsWith('city:'))}
    <div class="actions">${btn(t('Fermer'), { id: 'rpclose' })}</div></div>`;
  openDialog(box);
  const close = () => box.remove();
  const choisit = k => { trip[cible] = k; close(); uiAfterClose(renderRoute); };
  box.querySelector('#rpclose').onclick = close;
  box.addEventListener('click', e => { if (e.target === box) close(); });
  box.querySelectorAll('[data-pk]').forEach(r => r.onclick = () => choisit(r.dataset.pk));
  box.querySelector('#rsearch').onsubmit = e => {
    e.preventDefault();
    const q = box.querySelector('#rq').value.trim();
    if (!q || !window.Meteo) return;
    const out = box.querySelector('#rplaces');
    out.innerHTML = `<p class="empty">${t('Recherche…')}</p>`;
    placeHandler = r => {
      placeHandler = null;
      const res = r.results || [];
      out.innerHTML = r.error ? `<p class="wx-err">${t('Pas de connexion')}</p>` : res.length
        ? `<div class="plist">${res.map((p, i) => listRow({ title: p.name, sub: placeSub(p), data: { pr: i } })).join('')}</div>` : `<p class="empty">${t('Aucune ville trouvée')}</p>`;
      out.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => {
        const p = res[+b.dataset.pr], id = String(p.id);
        if (!cities().some(c => c.id === id)) store.set('cities', [...cities(), { id, name: p.name, sub: placeSub(p), lat: p.latitude, lon: p.longitude }]);
        choisit('city:' + id);
      });
    };
    Meteo.places(q);
  };
}
// Feuille de choix d'une trace enregistrée.
function routePickTrace() {
  const box = document.createElement('div');
  box.className = 'modal sheet';
  box.innerHTML = `<div class="modal-card"><h2>${t('Trace')}</h2><div class="plist">${traces().slice(0, 15).map(x => listRow({ title: traceName(x), sub: new Date(x.start).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' }), data: { pt: x.id } })).join('')}</div>
    <div class="actions">${btn(t('Fermer'), { id: 'rpclose' })}</div></div>`;
  openDialog(box);
  const close = () => box.remove();
  box.querySelector('#rpclose').onclick = close;
  box.addEventListener('click', e => { if (e.target === box) close(); });
  box.querySelectorAll('[data-pt]').forEach(r => r.onclick = () => { trip.trace = r.dataset.pt; close(); uiAfterClose(renderRoute); });
}
function routeResult(r) {
  if (!location.hash.startsWith('#/trajet') || !$('#rout')) return;
  $('#rgo').disabled = false; $('#rgo').textContent = t('Calculer');
  if (r.error || r.data.length < routeData.length) { $('#rerr').textContent = t('Pas de connexion'); $('#rerr').hidden = false; return; }
  const speed = SPEEDS.find(s => s[0] === trip.mode)[2], dep = trip.later ? new Date(trip.depart).getTime() || Date.now() : Date.now();
  const rows = routeData.map((p, i) => {
    const d = r.data[i], eta = dep + p.cum / 1000 / speed * 3600000;
    const times = d.hourly.time.map(x => new Date(x).getTime());
    let k = times.findIndex(x => x > eta - 1800000);
    if (k < 0) return { p, eta, none: true };
    const h = d.hourly;
    return { p, eta, code: h.weather_code[k], t: h.temperature_2m[k], rain: (h.precipitation || [])[k], prob: (h.precipitation_probability || [])[k], wind: (h.wind_speed_10m || [])[k], gust: (h.wind_gusts_10m || [])[k] };
  });
  const ok = rows.filter(x => !x.none);
  // Points à surveiller : valeurs les plus fortes du trajet, sans seuil d'alerte inventé.
  const top = (key) => ok.reduce((m, x) => (x[key] ?? -1e9) > (m ? m[key] : -1e9) ? x : m, null);
  const km = x => `km ${num(x.p.cum / 1000, x.p.cum < 10000 ? 1 : 0)}`;
  const notes = [];
  ok.filter(x => x.code >= 95).slice(0, 1).forEach(x => notes.push([t('Orage'), km(x)]));
  const rain = top('rain'); if (rain && rain.rain >= 0.1) notes.push([t('Pluie la plus forte'), `${num(rain.rain, 1)} mm/h`, km(rain)]);
  const gust = top('gust'); if (gust) notes.push([t('Rafales les plus fortes'), `${r0(gust.gust)} km/h`, km(gust)]);
  const cold = ok.filter(x => x.t != null).reduce((m, x) => x.t < (m ? m.t : 1e9) ? x : m, null); if (cold && cold.t <= 0) notes.push([t('Gel'), `${r0(cold.t)} °C`, km(cold)]);
  $('#rout').innerHTML = `${notes.length ? `<div class="ustats">${notes.map(([l, v, note]) => uiStat(l, v, { note })).join('')}</div>` : ''}
    <div class="wx-days">${rows.map(x => `<div class="wx-j"><span class="sym">${x.none ? '' : wsym(x.code, x.eta, x.p.lat, x.p.lon)}</span><b>${km(x)} · ${fmtTime(new Date(x.eta))}</b>
      <small>${x.none ? t('Hors des prévisions') : `${wmo(x.code)[0]}${x.rain >= 0.1 ? `, ${num(x.rain, 1)} mm` : ''}${x.prob ? ` · ${t('{n} %', { n: x.prob })}` : ''} · ${t('vent {v}, rafales {r} km/h', { v: r0(x.wind), r: r0(x.gust) })}`}</small>
      <span class="tt">${x.none ? '—' : `<span class="${tcls(x.t)}">${r0(x.t)}°</span>`}</span></div>`).join('')}</div>
    <p class="attrib">${trip.kind === 'trace' ? (trip.rev ? t('Le long de la trace, à l’envers') : t('Le long de la trace')) : t('En ligne droite de A à B')} · ${fmtDist(routeData[routeData.length - 1].cum)} · Open-Meteo · CC BY 4.0</p>`;
}

// Tendance sur 3 h, d'après les seuils du Met Office.
function tendency(dp) {
  const a = Math.abs(dp), h = dp > 0;
  if (a < 0.1) return t('Stable');
  if (a <= 1.5) return h ? t('En hausse lente') : t('En baisse lente');
  if (a <= 3.5) return h ? t('En hausse') : t('En baisse');
  if (a <= 6) return h ? t('En hausse rapide') : t('En baisse rapide');
  return h ? t('En hausse très rapide') : t('En baisse très rapide');
}

// Demi-arc du baromètre (2.59), de 960 à 1060 hPa.
function baroArc(p, sub = 'hPa') {
  const L = Math.PI * 42, f = Math.max(0, Math.min(1, (p - 960) / 100)), d = 'M8 52 A42 42 0 0 1 92 52';
  return `<svg viewBox="0 0 100 58" aria-hidden="true"><path class="g-track" d="${d}"/><path class="g-val" d="${d}" stroke-dasharray="${L.toFixed(1)}" stroke-dashoffset="${(L * (1 - f)).toFixed(1)}"/><text x="50" y="48">${Math.round(p)}</text></svg><span>${sub}</span>`;
}
function drawBaro() {
  const box = $('#baro');
  if (!box || !window.Baro) return;
  const b = JSON.parse(Baro.data());
  if (!b.has) { box.innerHTML = `<h2 class="wx-h">${t('Baromètre')}</h2><p class="empty">${t('Pas de baromètre sur ce téléphone')}</p>`; return; }
  const s = b.s;
  let html = `<h2 class="wx-h">${t('Baromètre')}</h2>`;
  if (!s.length) { box.innerHTML = html + `<p class="empty">${t('Premier relevé en cours')}</p>`; return; }
  const [tl, pl] = s[s.length - 1];
  const target = tl - 3 * 3600000;
  const past = s.filter(([at]) => Math.abs(at - target) <= 30 * 60000).sort((a, c) => Math.abs(a[0] - target) - Math.abs(c[0] - target))[0];
  const wb = $('#wxbaro');
  // Flèche de tendance sur 3 h, si elle est connue et marquée.
  const dp3 = past ? pl - past[1] : 0;
  if (wb) { wb.hidden = false; wb.innerHTML = baroArc(pl, `${Math.abs(dp3) >= 0.1 ? `<i class="tend${dp3 > 0 ? ' up' : ''}" role="img" aria-label="${dp3 > 0 ? t('en hausse') : t('en baisse')}">${icon('down')}</i>` : ''}hPa`); }
  html += `<div class="baro-now"><span class="b-arc">${baroArc(pl, '')}</span><div><b>${num(pl, 1)} hPa</b>`;
  if (past) {
    const dp = pl - past[1];
    html += `<span>${tendency(dp)} · ${t('{ecart} en 3 h', { ecart: `${dp >= 0 ? '+' : '−'}${num(Math.abs(dp), 1)} hPa` })}</span>`;
  } else html += `<span>${t('Tendance après 3 h de relevés')}</span>`;
  html += '</div></div>';
  if (s.length > 1) {
    const t0 = s[0][0], t1 = tl, ps = s.map(x => x[1]);
    const lo = Math.min(...ps) - 0.5, hi = Math.max(...ps) + 0.5;
    const pts = s.map(([at, p]) => `${((at - t0) / Math.max(t1 - t0, 1) * 300).toFixed(1)},${(60 - (p - lo) / (hi - lo) * 60).toFixed(1)}`).join(' ');
    const hours = Math.round((t1 - t0) / 3600000);
    html += axisWrap(`<svg class="spark" viewBox="0 -4 300 68" preserveAspectRatio="none"><polyline points="${pts}"/></svg>`,
      `${num(hi, 1)} hPa`, `${num(lo, 1)} hPa`, t('il y a {duree}', { duree: t('{n} h', { n: hours }) }), t('maintenant'))
      + `<p class="attrib">${t('{n} dernières heures · de {min} à {max} hPa', { n: hours, min: num(Math.min(...ps), 1), max: num(Math.max(...ps), 1) })}</p>`;
  }
  box.innerHTML = html;
}

// ----- Visible des autres fichiers -----
window.renderWeather = renderWeather; // pages ouvertes par app.js
window.renderRoute = renderRoute;
window.meteoPage = positionRecue; // réponses de Weather.java, transmises par app-meteo.js
window.meteoVilles = villesRecues;
window.meteoTrajet = routeResult;
// Appelée par Android et posée plus haut : onPlaces (Weather.java).
