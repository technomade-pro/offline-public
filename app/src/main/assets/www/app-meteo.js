// ---------- Météo ----------
// Prévisions téléchargées par Weather.java (Open-Meteo), relevés de pression par Barometer.java.
const WMO = {
  0: [t('Ciel dégagé'), 'wx-sun'], 1: [t('Peu nuageux'), 'wx-sun-cloud'], 2: [t('Partiellement nuageux'), 'wx-sun-cloud'], 3: [t('Couvert'), 'wx-cloud'],
  45: [t('Brouillard'), 'wx-fog'], 48: [t('Brouillard givrant'), 'wx-fog'],
  51: [t('Bruine légère'), 'wx-drizzle'], 53: [t('Bruine'), 'wx-drizzle'], 55: [t('Bruine dense'), 'wx-drizzle'],
  56: [t('Bruine verglaçante'), 'wx-ice'], 57: [t('Bruine verglaçante'), 'wx-ice'],
  61: [t('Pluie faible'), 'wx-rain'], 63: [t('Pluie'), 'wx-rain'], 65: [t('Pluie forte'), 'wx-rain'],
  66: [t('Pluie verglaçante'), 'wx-ice'], 67: [t('Pluie verglaçante'), 'wx-ice'],
  71: [t('Neige faible'), 'wx-snow'], 73: [t('Neige'), 'wx-snow'], 75: [t('Neige forte'), 'wx-snow'], 77: [t('Grains de neige'), 'wx-snow'],
  80: [t('Averses'), 'wx-showers'], 81: [t('Averses'), 'wx-showers'], 82: [t('Fortes averses'), 'wx-storm'],
  85: [t('Averses de neige'), 'wx-snow'], 86: [t('Fortes averses de neige'), 'wx-snow'],
  95: [t('Orage'), 'wx-storm'], 96: [t('Orage avec grêle'), 'wx-storm'], 99: [t('Orage avec grêle'), 'wx-storm'],
};
const wmo = c => WMO[c] || ['—', ''];
// Symbole selon l'heure : la nuit (entre le coucher et le lever du soleil, calculés sur place), lune au lieu du soleil.
// Couleurs de la météo (2.0.43, demande de Jim) : température en classe t0 (glacial) à t7 (canicule), fond des heures
// selon le temps (soleil, nuit, nuages, pluie, neige, orage). Couleurs dans style.css, neutralisées en Nuit rouge.
const tcls = c => `t${c <= -5 ? 0 : c <= 0 ? 1 : c <= 7 ? 2 : c <= 13 ? 3 : c <= 19 ? 4 : c <= 25 ? 5 : c <= 31 ? 6 : 7}`;
const wxBg = (code, sym) => /wx-moon/.test(sym) ? 'wb-nuit' : { soleil: 'wb-soleil', nuages: 'wb-nuages', brouillard: 'wb-nuages', pluie: 'wb-pluie', verglas: 'wb-pluie', neige: 'wb-neige', orage: 'wb-orage' }[WX_KIND(code)] || '';
function wsym(code, when, lat, lon) {
  const sym = wmo(code)[1];
  if (code > 2 || lat == null) return icon(sym);
  const t = new Date(when), noon = new Date(t); noon.setHours(12, 0, 0, 0);
  const sun = sunTimes(noon, lat, lon).sun;
  const night = sun === 'down' || (Array.isArray(sun) && (t < sun[0] || t > sun[1]));
  return icon(night ? (code === 0 ? 'wx-moon' : code === 1 ? 'wx-moon-cloud' : 'wx-cloud') : sym);
}
const r0 = v => v == null ? '—' : Math.round(v);
let weatherBusy = false;

// Villes favorites : [{ id, name, sub, lat, lon }] ; prévisions gardées dans « wxc_<id> ».
const cities = () => store.get('cities', []);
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
    weatherBusy = true;
    renderWeather();
    window.scrollTo(0, 0);
    Meteo.many('city:' + id, String(p.latitude), String(p.longitude));
  });
};
window.onWeatherMany = r => {
  if (r.key === 'route') return routeResult(r);
  weatherBusy = false;
  if (r.key === 'cities') refreshMark('villes', !r.error, r.error ? t('Pas de connexion') : `${t('À jour')} (${cities().length})`);
  if (!r.error) {
    if (r.key === 'cities') cities().forEach((c, i) => r.data[i] && store.set('wxc_' + c.id, { at: r.at, data: r.data[i] }));
    else store.set('wxc_' + r.key.slice(5), { at: r.at, data: r.data[0] });
  }
  if (location.hash.startsWith('#/meteo') && $('#wx')) {
    const sel = cities().find(c => c.id === wxSel);
    drawWeather(sel ? cityRaw(sel.id) : Meteo.load(), r.error && (sel ? r.key !== 'cities' : false) ? 'reseau' : undefined);
  }
};

function drawWeather(raw, error) {
  const box = $('#wx');
  if (!box) return;
  const w = raw ? JSON.parse(raw) : null;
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
        <small>${d.hourly.precipitation_probability[i] ? t('{n} %', { n: d.hourly.precipitation_probability[i] }) : ''}</small></div>`; }).join('') + '</div>';
    }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = d.daily.time.map((x, i) => ({ jo: new Date(x + 'T00:00'), i })).filter(x => x.jo >= today);
    html += '<div class="wx-days">' + days.map(({ jo, i }) => {
      const dd = d.daily;
      const n = Math.round((jo - today) / 864e5), jour = jo.toLocaleDateString(LOCALE, { weekday: 'long' });
      const mm = dd.precipitation_sum[i] >= 0.1 ? `, ${num(dd.precipitation_sum[i], 1)} mm` : '';
      return `<div class="wx-j"><span class="sym">${icon(wmo(dd.weather_code[i])[1])}</span><b>${n === 0 ? t('Aujourd’hui') : n === 1 ? t('Demain') : jour[0].toUpperCase() + jour.slice(1)}</b>
        <small>${wmo(dd.weather_code[i])[0]}${mm} · ${t('vent {v}, rafales {r} km/h', { v: r0(dd.wind_speed_10m_max[i]), r: r0(dd.wind_gusts_10m_max[i]) })}</small>
        <span class="tt"><span class="${tcls(dd.temperature_2m_min[i])}">${r0(dd.temperature_2m_min[i])}°</span> / <span class="${tcls(dd.temperature_2m_max[i])}">${r0(dd.temperature_2m_max[i])}°</span></span></div>`;
    }).join('') + '</div>';
    if (!days.length) html += `<p class="empty">${t('Prévisions expirées')}</p>`;
    html += `<p class="attrib">${t('Prévisions du {date} à {heure}', { date: at.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' }), heure: at.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' }) })}
      · ${num(d.latitude, 2)}, ${num(d.longitude, 2)} · Open-Meteo · CC BY 4.0</p>`;
  }
  box.innerHTML = html + `<div class="actions">${btn}</div>${err ? `<p class="wx-err">${err}</p>` : ''}`;
  if (!wxSel && $('#wxbaro')) drawBaro();
  $('#wxget').onclick = () => {
    if (!window.Meteo) return;
    weatherBusy = true;
    drawWeather(raw);
    const sel = cities().find(c => c.id === wxSel);
    if (sel) { Meteo.many('city:' + sel.id, String(sel.lat), String(sel.lon)); return; }
    Meteo.refresh();
    // Les villes favorites sont actualisées en même temps, en une demande.
    const cs = cities();
    if (cs.length) Meteo.many('cities', cs.map(c => c.lat).join(','), cs.map(c => c.lon).join(','));
  };
}
window.onWeather = res => {
  weatherBusy = false;
  refreshMark('meteo', !res.error, res.error === 'position' ? t('Position inconnue') : res.error ? t('Pas de connexion') : t('À jour'));
  tick();
  drawWeather(res.error ? (window.Meteo ? Meteo.load() : '') : JSON.stringify(res), res.error);
};

// ----- Météo d'un trajet -----
// Points tous les N km, en ligne droite de A à B ou le long d'une trace ; météo à l'heure de passage
// estimée d'après l'allure et l'heure de départ.
// [clé, libellé, km/h, écart de départ en km] ; l'écart entre deux points se règle ensuite au curseur, de 1 à 30 km
// (2.0.12) ; changer d'allure remet le curseur à l'écart de cette allure.
const SPEEDS = [['pied', t('À pied'), 4, 1], ['velo', t('Vélo'), 15, 5], ['auto', t('Voiture'), 70, 20]];
let trip = { kind: 'ab', from: 'pos', to: '', trace: '', rev: false, step: 1, mode: 'pied', later: false, depart: '' };
let routeData = null;
function routePlaces() {
  const own = window.Meteo && Meteo.load() ? JSON.parse(Meteo.load()).data : null;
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
  onFix = f => { if (f.lat != null) lastFix = { lat: f.lat, lon: f.lon }; };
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
  if (r.error) { $('#rerr').textContent = t('Pas de connexion'); $('#rerr').hidden = false; return; }
  const speed = SPEEDS.find(s => s[0] === trip.mode)[2], dep = trip.later ? new Date(trip.depart).getTime() || Date.now() : Date.now();
  const rows = routeData.map((p, i) => {
    const d = r.data[i], eta = dep + p.cum / 1000 / speed * 3600000;
    const times = d.hourly.time.map(x => new Date(x).getTime());
    let k = times.findIndex(x => x > eta - 1800000);
    if (k < 0) return { p, eta, none: true };
    const h = d.hourly;
    return { p, eta, code: h.weather_code[k], t: h.temperature_2m[k], rain: h.precipitation[k], prob: h.precipitation_probability[k], wind: h.wind_speed_10m[k], gust: h.wind_gusts_10m[k] };
  });
  const ok = rows.filter(x => !x.none);
  // Points à surveiller : valeurs les plus fortes du trajet, sans seuil d'alerte inventé.
  const top = (key) => ok.reduce((m, x) => (x[key] ?? -1e9) > (m ? m[key] : -1e9) ? x : m, null);
  const km = x => `km ${num(x.p.cum / 1000, x.p.cum < 10000 ? 1 : 0)}`;
  const notes = [];
  ok.filter(x => x.code >= 95).slice(0, 1).forEach(x => notes.push([t('Orage'), km(x)]));
  const rain = top('rain'); if (rain && rain.rain >= 0.1) notes.push([t('Pluie la plus forte'), `${num(rain.rain, 1)} mm/h`, km(rain)]);
  const gust = top('gust'); if (gust) notes.push([t('Rafales les plus fortes'), `${r0(gust.gust)} km/h`, km(gust)]);
  const cold = ok.reduce((m, x) => x.t < (m ? m.t : 1e9) ? x : m, null); if (cold && cold.t <= 0) notes.push([t('Gel'), `${r0(cold.t)} °C`, km(cold)]);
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

// Salut, heure et date de l'accueil.
function greeting(h) {
  if (h >= 5 && h < 12) return t('Bonjour');
  if (h >= 12 && h < 18) return t('Bon après-midi');
  if (h >= 18 && h < 22) return t('Bonsoir');
  return t('Bonne nuit');
}
// Téléphone couché (2.0.34) : barres d'Offline masquées partout ; un appui hors bouton, lien ou champ les montre ou les cache.
// La carte gère ses appuis elle-même (carte.js). Elles se masquent à nouveau en changeant de page (body.className).
document.addEventListener('click', e => {
  if (!matchMedia('(orientation: landscape)').matches || String(getSelection())) return;
  const t = e.target;
  if (!(t instanceof Element) || t.closest('#fullmap, a, button, input, select, textarea, label, summary, [role="button"], [contenteditable], .modal, .bar, .bottomnav')) return;
  if (getComputedStyle(t).cursor === 'pointer') return;
  document.body.classList.toggle('mbarres');
});
function tick() {
  const now = new Date();
  // Heure dans la barre du haut (2.0.9), masquée depuis 2.0.34 : les barres d'Android sont toujours affichées.
  const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  document.querySelectorAll('.bar-clock').forEach(e => { if (e.textContent !== hm) e.textContent = hm; });
  // État du réseau revérifié avec l'horloge (icône ⟳ verte ou grise).
  if (window.Maint && window.onNet) onNet(Maint.online());
  homeStats(now);
}
// Durée écoulée, courte : « à l'instant », « il y a 12 min », « il y a 3 h », « il y a 3 j ».
const agoCourt = ms => ms < 3600e3 ? t('{n} min', { n: Math.floor(ms / 60e3) }) : ms < 864e5 ? t('{n} h', { n: Math.floor(ms / 3600e3) }) : t('{n} j', { n: Math.floor(ms / 864e5) });
const ago = ms => ms < 60e3 ? t('à l’instant') : t('il y a {duree}', { duree: agoCourt(ms) });
// Jauges de l'accueil (2.58). Anneau : batterie ; demi-arc : course du soleil ; deux flèches en cercle : fraîcheur des données,
// pleines juste après une synchronisation, vides au bout de 7 jours.
const gaugeBox = (href, cls, svg, ic, label, value) =>
  `<a class="gauge${cls ? ' ' + cls : ''}" href="${href}" aria-label="${t('{nom} : {valeur}', { nom: label, valeur: value })}">${svg}<span class="gauge-l">${icon(ic)}${label}</span></a>`;
function gaugeRing(f, value, label, ic, cls, href) {
  const C = 213.6;
  return gaugeBox(href, cls, `<svg viewBox="0 0 84 84" aria-hidden="true"><circle class="g-track" cx="42" cy="42" r="34"/>`
    + `<circle class="g-val" cx="42" cy="42" r="34" transform="rotate(-90 42 42)" stroke-dasharray="${C}" stroke-dashoffset="${(C * (1 - Math.min(1, f))).toFixed(1)}"/>`
    + `<text x="42" y="48">${value}</text></svg>`, ic, label, value);
}
// Demi-arc de la course du soleil (accueil, page Éphéméride).
function sunArc(f, value) {
  f = Math.min(1, Math.max(0, f));
  const a = Math.PI * (1 - f), x = (70 + 56 * Math.cos(a)).toFixed(1), y = (66 - 56 * Math.sin(a)).toFixed(1), L = Math.PI * 56;
  return `<svg class="g-wide" viewBox="0 -14 140 88" aria-hidden="true">`
    + `<path class="g-dash" d="M14 66 A56 56 0 0 1 126 66"/><path class="g-arc" d="M14 66 A56 56 0 0 1 126 66" stroke-dasharray="${L.toFixed(1)}" stroke-dashoffset="${(L * (1 - f)).toFixed(1)}"/>`
    + `<line class="g-hz" x1="4" y1="66" x2="136" y2="66"/><circle class="g-halo" cx="${x}" cy="${y}" r="14"/><circle class="g-sun" cx="${x}" cy="${y}" r="9"/>`
    + `<text x="70" y="59">${value}</text></svg>`;
}
function gaugeSun(f, value, label, nuit) {
  return gaugeBox('#/soleil', nuit ? 'nuit' : '', sunArc(f, value), nuit ? 'sunrise' : 'sunset', label, value);
}
// Cadran des outils de mesure (2.59) : anneau à l'accent sur une carte carbone, valeur et unité au centre.
// meterSet(id, f) règle l'anneau (f de 0 à 1) ; la valeur se met à jour par son id, comme avant.
const METER_C = 289;
const meter = (id, valId, unit, subId = '', f = 0) => `<div class="meter" id="${id}"><svg viewBox="0 0 100 100" aria-hidden="true">`
  + `<circle class="g-track" cx="50" cy="50" r="46"/><circle class="g-val" cx="50" cy="50" r="46" transform="rotate(-90 50 50)" stroke-dasharray="${METER_C}" stroke-dashoffset="${(METER_C * (1 - f)).toFixed(1)}"/></svg>`
  + `<div class="meter-c"><b id="${valId}">—</b><span>${unit}</span>${subId ? `<small id="${subId}"></small>` : ''}</div></div>`;
function meterSet(id, f, cls) {
  const m = document.getElementById(id);
  if (!m) return;
  m.querySelector('.g-val').style.strokeDashoffset = (METER_C * (1 - Math.max(0, Math.min(1, f || 0)))).toFixed(1);
  m.classList.toggle('warn', cls === 'warn');
}
function gaugeSync(f, value, cls) {
  const L = 73.3, f1 = Math.min(f * 2, 1), f2 = Math.max(f * 2 - 1, 0);
  const arc = (d, k) => `<path class="g-track" d="${d}"/><path class="g-val" d="${d}" stroke-dasharray="${L}" stroke-dashoffset="${(L * (1 - k)).toFixed(1)}"/>`;
  return gaugeBox('#/actualiser', cls, `<svg viewBox="0 0 84 84" aria-hidden="true">${arc('M13.8 31.7 A30 30 0 0 1 70.2 31.7', f1)}`
    + `<polygon class="${f1 >= 1 ? 'g-on' : 'g-off'}" points="72.3,38.6 76.5,29.4 64.6,33.8"/>${arc('M70.2 52.3 A30 30 0 0 1 13.8 52.3', f2)}`
    + `<polygon class="${f2 >= 1 ? 'g-on' : 'g-off'}" points="11.7,45.4 7.5,54.6 19.4,50.2"/><text class="g-small" x="42" y="48">${value}</text></svg>`, 'sync', t('Synchro'), value);
}
// Pastilles de l'accueil : quelques chiffres lus d'un coup d'œil, sans réseau. Une pastille sans donnée n'apparaît pas ;
// trace, rappel, pression et données anciennes n'apparaissent que lorsqu'ils disent quelque chose.
function homeStats(now) {
  const el = $('#stats');
  if (!el || !document.body.classList.contains('home')) return;
  const out = [];
  const pill = (href, cls, html) => out.push(`<a class="stat${cls ? ' ' + cls : ''}" href="${href}">${html}</a>`);
  const ms = now.getTime();
  // Météo de l'heure en cours, tirée des prévisions déjà téléchargées.
  const w = ownWeatherAt(ms);
  if (w) pill('#/meteo', '', `<span class="sym">${wsym(w.code, now, w.lat, w.lon)}</span><span class="${tcls(w.t)}">${r0(w.t)}°</span>${w.g >= 40 ? ` · ${t('rafales {v} km/h', { v: r0(w.g) })}` : ''}`);
  // Prochain changement de temps (2.0.4) : « Pluie dans 2 h », « Soleil dans 3 h »… ambre pour orage, neige, verglas, rafales.
  const mc = meteoChange(ownForecast(), ms);
  if (mc) pill('#/meteo', mc.warn ? 'warn' : '', `${icon(mc.ic)} ${mc.txt}`);
  // Soleil : coucher du jour, ou lever suivant une fois la nuit tombée.
  const pos = lastFix || (w ? { lat: w.lat, lon: w.lon } : null);
  // Jauges (2.58) : batterie, course du soleil, fraîcheur des données, dans un bandeau au-dessus des pastilles.
  const gauges = [];
  if (pos) {
    const day = d => { const x = sunTimes(d, pos.lat, pos.lon).sun; return Array.isArray(x) ? x.map(v => v.getTime()) : null; };
    const today = day(now);
    if (today) {
      const [rise, set] = today;
      if (ms >= rise && ms < set) gauges.push(gaugeSun((ms - rise) / (set - rise), fmtTime(new Date(set)), t('Coucher'), false));
      else {
        // Nuit : l'arc compte du coucher de la veille (ou du jour) jusqu'au lever suivant.
        const prev = ms < rise ? day(new Date(ms - 864e5)) : today, next = ms < rise ? today : day(new Date(ms + 864e5));
        if (prev && next) gauges.push(gaugeSun((ms - prev[1]) / (next[0] - prev[1]), fmtTime(new Date(next[0])), t('Lever'), true));
      }
    }
  }
  // Batterie : rouge à 20 % et moins, hors charge.
  const b = window.Device && Device.battery ? Device.battery() : 0;
  if (b) gauges.unshift(gaugeRing(Math.abs(b) / 100, t('{n} %', { n: Math.abs(b) }), t('Batterie'), b < 0 ? 'charging' : 'battery', b > 0 && b <= 20 ? 'low' : '', '#/'));
  // État du pays : niveaux de la Veille nationale, montrés sur l'écran de droite et, au besoin, par une ligne (fin de la fonction).
  const obs = store.get('obs', null);
  const L = obs ? obsLevels(obs) : {};
  // Trace en cours : distance et durée, pour ne pas l'oublier allumée.
  if (traceState() !== 'idle') {
    const segs = parseTrack(window.Track ? Track.points('') : '');
    const pts = segs.flat(), st = trackStats(segs);
    const dur = pts.length ? fmtClock(ms - pts[0].t).replace(/:\d\d$/, '') : '';
    pill('#/trace', 'rec', `${icon('rec')} ${fmtDist(st.dist)}${dur ? ' · ' + dur : ''}`);
  }
  // Suivi d'une trace en cours (FollowService) : un appui y revient.
  const fol = store.get('follow', null);
  if (fol && (!window.Follow || Follow.running())) pill(`#/suivre?t=${fol.t}${fol.r ? '&r=1' : ''}`, 'rec', `↝ ${t('Suivi en cours')}`);
  else if (fol && window.Follow) store.set('follow', null);
  // Pression du baromètre (2.59 : toujours affichée) ; ambre quand elle chute de 3 hPa ou plus en 3 heures : le temps se gâte.
  try {
    const ba = window.Baro ? JSON.parse(Baro.data()) : null;
    if (ba && ba.has && ba.s.length) {
      const [tl, pl] = ba.s[ba.s.length - 1], old = ba.s.filter(([ts]) => ts <= tl - 3 * 3600e3).pop();
      const chute = old && pl - old[1] <= -3;
      pill('#/meteo', chute ? 'warn' : 'baro', `${icon(chute ? 'trend-down' : 'gauge')} ${Math.round(pl)} hPa`);
    }
  } catch {}
  // Dernière synchronisation réussie (toutes lignes de « Synchronisation » confondues), toujours affichée ; ambre après 7 jours.
  const syncs = REFRESH.map(([k]) => lastSync(k)).filter(Boolean);
  const last = syncs.length ? Math.max(...syncs) : 0;
  // Court (2.0.43) : « 3 min », pour tenir sur la même ligne que les autres pastilles.
  gauges.push(gaugeSync(last ? Math.max(0, 1 - (ms - last) / (7 * 864e5)) : 0, last ? agoCourt(ms - last) : t('jamais'), last && ms - last <= 7 * 864e5 ? '' : 'warn'));
  const g = $('#gauges');
  if (g) { g.innerHTML = gauges.join(''); g.hidden = !gauges.length; }
  el.innerHTML = out.join('');
  el.hidden = !out.length;
  // Veille nationale (2.0.4) : une icône par domaine, à la couleur de son niveau (vert normal, jaune vigilance, orange
  // alerte, rouge critique, bleu information, gris sans données), niveau écrit dessous ; un appui ouvre son détail.
  // Sur l'écran de droite depuis la 161.
  const detail = { eau: obs && obs.vigieau && obs.vigieau.lvl >= 1 ? t('Restrictions d\x27eau : {niveau}', { niveau: t(obs.vigieau.label).toLowerCase() }) : t('Vigilance crues'),
    meteo: obs && obs.meteo ? `${t(['Vigilance', 'Vigilance verte', 'Vigilance jaune', 'Vigilance orange', 'Vigilance rouge'][obs.meteo.dep || 0])}${obs.meteo.phen && obs.meteo.phen.length ? ' · ' + obs.meteo.phen.map(x => t(x[0]).toLowerCase()).join(', ') : ''}` : '',
    elec: t('Signal Ecowatt'), carbu: L.carbu ? L.carbu[1].replace(/\n/g, ' · ') : '' };
  const row = $('#alerts');
  setHtml(row, OBS_DOMAINS.map(([k, label, ic]) => {
    const l = L[k] ? L[k][0] : null;
    return `<button class="vic ${lvlClass(l)}" data-v="${k}" aria-label="${t('{nom} : {valeur}', { nom: label, valeur: lvlText(l) })}"><i>${icon(ic)}</i><span>${VEILLE_COURT[k] || label}</span><small>${lvlText(l)}</small></button>`;
  }).join(''));
  row.hidden = false;
  row.querySelectorAll('[data-v]').forEach(b => b.onclick = () => openVeille(b.dataset.v, L, detail));
}
const VEILLE_COURT = { alim: t('Aliments') };
// Réécrit seulement ce qui change : l'horloge repasse toutes les 10 secondes, le lecteur d'écran garde sa place.
const setHtml = (el, h) => { if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } };
// Détail d'un domaine de la Veille nationale, en feuille comme le panneau d'état.
function openVeille(k, L, detail) {
  const [, label, ic] = OBS_DOMAINS.find(d => d[0] === k);
  const [l, txt, date] = L[k] || [null, '', 0];
  // Texte de la carte de la Veille ; en plus, les phénomènes pour la météo et le signal Ecowatt pour l'électricité.
  const lignes = [...String(txt || '').split('\n'), ['meteo', 'elec'].includes(k) ? detail[k] : ''].filter(Boolean);
  const box = document.createElement('div');
  box.className = 'modal sheet';
  box.innerHTML = `<div class="modal-card vsheet ${lvlClass(l)}"><div class="vsheet-h">${icon(ic)}<h2>${label}</h2><span class="lvl-pill">${lvlText(l)}</span></div>
    ${lignes.map(x => `<p>${escapeHtml(x)}</p>`).join('')}${date ? `<p class="vsheet-t">${t('Données du {date}', { date: dataWhen(date) })}</p>` : ''}
    <div class="actions">${btn(t('Fermer'), { id: 'vclose' })}${btn(t('Veille nationale'), { kind: 'solid', id: 'vgo' })}</div></div>`;
  openDialog(box);
  const close = () => box.remove();
  box.querySelector('#vclose').onclick = close;
  box.querySelector('#vgo').onclick = () => { close(); uiAfterClose(() => { location.hash = `#/observatoire?d=${k}`; }); };
  box.addEventListener('click', e => { if (e.target === box) close(); });
}
// Les pages qui glissaient (alertes, agenda, tâches) ont laissé place à une seule page (refonte, lot 5).
// Tâche cochée depuis l'accueil.
$('#dash').addEventListener('change', e => {
  const c = e.target.closest('[data-todo]');
  if (!c) return;
  store.set('todos', todos().map(x => x.id === c.dataset.todo ? { ...x, done: true } : x));
  setTimeout(renderHome, 400);
});
// Bloc « Aujourd'hui » de l'accueil : prochains rendez-vous (4 au plus) et tâches à faire (4 au plus, cochables).
function homeDash() {
  const now = Date.now(), today = new Date().toDateString(), tomorrow = new Date(now + 864e5).toDateString();
  const day = at => { const d = new Date(at); const ds = d.toDateString(); return ds === today ? t('Auj.') : ds === tomorrow ? t('Demain') : d.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' }); };
  const rdv = events().map(e => ({ e, at: new Date(`${e.date}T${e.time || '00:00'}`).getTime() }))
    .filter(x => x.at >= now - 3600e3 || (!x.e.time && new Date(x.at).toDateString() === today)).sort((a, b) => a.at - b.at);
  const open = todos().filter(x => !x.done).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const ymd = new Date(now - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const out = [];
  if (rdv.length) out.push(`<div class="blk"><a class="dash-h" href="#/calendrier"><b>${t('Agenda')}</b><small>${rdv.length > 4 ? `+${rdv.length - 4}` : ''}</small></a><div class="dash">`
    + rdv.slice(0, 4).map(({ e, at }) => `<a class="dash-r" href="#/calendrier"><span class="dash-t">${day(at)}${e.time ? `<b>${t('{h} h {min}', { h: e.time.split(':')[0], min: e.time.split(':')[1] })}</b>` : ''}</span><span>${escapeHtml(e.title)}</span></a>`).join('') + '</div></div>');
  if (open.length) out.push(`<div class="blk"><a class="dash-h" href="#/taches"><b>${t('Tâches')}</b><small>${open.length > 4 ? `+${open.length - 4}` : ''}</small></a><div class="dash">`
    + open.slice(0, 4).map(x => `<label class="dash-r task"><input type="checkbox" data-todo="${x.id}"><span>${escapeHtml(x.text)}</span>${x.due ? `<small class="${x.due < ymd ? 'late' : ''}">${day(new Date(`${x.due}T12:00`).getTime())}</small>` : ''}</label>`).join('') + '</div></div>');
  return out;
}
// Prévisions de ma position (Meteo.load) : heure la plus proche, ou jour donné (AAAA-MM-JJ).
// Prochain changement de temps (2.0.4), sur les 12 heures à venir, tiré des prévisions heure par heure. Par ordre
// d'importance : orage, neige, verglas, rafales de 60 km/h et plus, pluie, brouillard, retour du soleil (de jour).
// Une heure compte comme pluvieuse par son code (pluie, averses, bruine) ou si la pluie est probable à plus de 50 %
// avec au moins 0,2 mm. Renvoie { txt, sub, ic, warn }, ou null si rien ne change.
const WX_KIND = c => c >= 95 ? 'orage' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'neige' : [56, 57, 66, 67].includes(c) ? 'verglas'
  : (c >= 51 && c <= 65) || (c >= 80 && c <= 82) ? 'pluie' : c === 45 || c === 48 ? 'brouillard' : c <= 1 ? 'soleil' : 'nuages';
const WX_NOM = { orage: 'Orage', neige: 'Neige', verglas: 'Verglas', pluie: 'Pluie', brouillard: 'Brouillard', soleil: 'Soleil' };
const WX_IC = { orage: 'wx-storm', neige: 'wx-snow', verglas: 'wx-ice', pluie: 'wx-rain', brouillard: 'wx-fog', soleil: 'wx-sun', rafales: 'wx-wind' };
const WX_PUIS = { soleil: 'éclaircies', nuages: 'temps couvert', pluie: 'pluie', neige: 'neige', verglas: 'verglas', orage: 'orage', brouillard: 'brouillard' };
function meteoChange(d, now = Date.now()) {
  const H = d && d.hourly;
  if (!H || !H.time) return null;
  const i0 = H.time.findIndex(x => new Date(x).getTime() > now - 3600e3);
  if (i0 < 0) return null;
  const hs = [];
  for (let i = i0; i < Math.min(H.time.length, i0 + 13); i++) {
    let k = WX_KIND(H.weather_code[i]);
    const pp = (H.precipitation_probability || [])[i], pr = (H.precipitation || [])[i];
    if ((k === 'soleil' || k === 'nuages') && pp > 50 && pr >= 0.2) k = 'pluie';
    hs.push({ t: new Date(H.time[i]), k, g: (H.wind_gusts_10m || [])[i] || 0 });
  }
  if (hs.length < 2) return null;
  const hh = d => t('{h} h', { h: d.getHours() });
  const dans = d => Math.max(1, Math.round((d - now) / 3600e3));
  const jour = x => { const s = sunTimes(x, d.latitude, d.longitude).sun; return Array.isArray(s) ? x >= s[0] && x < s[1] : true; };
  // Fin d'un épisode commencé à l'heure j : première heure suivante où il ne vaut plus.
  const finDe = (j, vaut) => { for (let x = j + 1; x < hs.length; x++) if (!vaut(hs[x])) return x; return -1; };
  const cur = hs[0];
  for (const k of ['orage', 'neige', 'verglas', 'rafales', 'pluie', 'brouillard', 'soleil']) {
    const vaut = k === 'rafales' ? x => x.g >= 60 : x => x.k === k;
    const warn = ['orage', 'neige', 'verglas', 'rafales'].includes(k);
    const nom = k === 'rafales' ? t('Rafales {v} km/h', { v: Math.round(Math.max(...hs.filter(vaut).map(x => x.g), 0)) }) : t(WX_NOM[k]);
    if (vaut(cur)) {
      if (k === 'soleil') continue;
      const f = finDe(0, vaut);
      if (f < 0) return { txt: t('{nom} encore {n} h', { nom, n: 12 }), sub: t('Sans interruption sur les 12 prochaines heures'), ic: WX_IC[k], warn };
      const n = Math.round((hs[f].t - now) / 3600e3);
      return { txt: n <= 6 ? t('{nom} jusqu\'à {heure}', { nom, heure: hh(hs[f].t) }) : t('{nom} encore {n} h', { nom, n }), sub: k === 'rafales' ? '' : t('Puis {temps}', { temps: t(WX_PUIS[hs[f].k]) }), ic: WX_IC[k], warn };
    }
    const j = hs.findIndex((x, i) => i > 0 && vaut(x) && (k !== 'soleil' || jour(x.t)));
    if (j < 0) continue;
    const f = finDe(j, vaut);
    const sub = f < 0 ? t('À partir de {heure}', { heure: hh(hs[j].t) }) : `${t('De {debut} à {fin}', { debut: hh(hs[j].t), fin: hh(hs[f].t) })}${k === 'soleil' || k === 'rafales' ? '' : ` · ${t('puis {temps}', { temps: t(WX_PUIS[hs[f].k]) })}`}`;
    return { txt: k === 'brouillard' ? t('Brouillard dès {heure}', { heure: hh(hs[j].t) }) : t('{nom} dans {n} h', { nom, n: dans(hs[j].t) }), sub, ic: WX_IC[k], warn };
  }
  return null;
}
function ownForecast() {
  try { const raw = window.Meteo ? Meteo.load() : ''; return raw ? JSON.parse(raw).data : null; } catch { return null; }
}
function ownWeatherAt(ms) {
  const d = ownForecast();
  if (!d || !d.hourly) return null;
  const i = d.hourly.time.findIndex(x => new Date(x).getTime() > ms - 3600000);
  return i < 0 ? null : { code: d.hourly.weather_code[i], t: d.hourly.temperature_2m[i], g: (d.hourly.wind_gusts_10m || [])[i], lat: d.latitude, lon: d.longitude };
}
function ownDay(day) {
  const d = ownForecast();
  if (!d || !d.daily) return null;
  const i = d.daily.time.indexOf(day);
  return i < 0 ? null : { code: d.daily.weather_code[i], max: d.daily.temperature_2m_max[i], min: d.daily.temperature_2m_min[i] };
}

// Outils qui servent chaque niveau du manuel : [lien, icône, libellé].
const NEED_TOOLS = {
  '1 · Urgence vitale': [['#/urgence', 'risk', 'Urgence'], ['#/c/Encyclopedie', 'med', ENCYCLO_TITLE], ['#/pims', 'shield', 'PFMS'], ['#/kit', 'bag', 'Kit d\'urgence'], ['#/radio', 'radio', 'Radio']],
  '2 · Se protéger': [['#/meteo', 'meteo', 'Météo'], ['#/foudre', 'bolt', 'Foudre'], ['#/carte?c=Refuge', 'pin', 'Refuges']],
  '3 · Boire': [['#/eau', 'drop', 'Ébullition'], ['#/carte?c=Eau%20potable', 'pin', 'Eau potable'], ['#/ressources?c=Source', 'leaf', 'Sources']],
  '4 · Manger': [['#/c/Autonomie', 'leaf', AUTO_TITLE], ['#/carte?s=Alimentation', 'pin', 'Alimentation'], ['#/ressources?c=March%C3%A9', 'leaf', 'Marchés']],
  '5 · Se mettre en sécurité': [['#/risques', 'risk', 'Risques'], ['#/observatoire', 'gauge', 'Veille nationale']],
  '6 · Être secouru et se déplacer': [['#/lampe', 'torch', 'Signaux'], ['#/boussole', 'compass', COMPASS], ['#/points', 'route', 'Mes parcours']],
  '7 · Tenir dans la durée': [['#/notes', 'note', 'Carnet'], ['#/applis', 'apps', 'Applications conseillées']],
};
function manualIndex() {
  const group = ([name, list]) => {
    const items = list.filter(([id]) => CONTENT[id]);
    const tools = (NEED_TOOLS[name] || []).map(([h, k, l]) => `<a class="need-t" href="${h}">${icon(k)}${t(l)}</a>`).join('');
    return items.length ? groupFold('man:' + name, t(name), `<section>${items.map(([id]) => chapterLink(id, TITLE[id])).join('')}${tools ? `<div class="need">${tools}</div>` : ''}</section>`, first(name)) : '';
  };
  const first = foldFirst('man:', GROUPS.filter(([, l]) => l.some(([id]) => CONTENT[id])).map(([n]) => n));
  return '<nav class="toc">' + GROUPS.map(group).join('') + '</nav>';
}

