// ----- Vitesse -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Compteur de la session : remis à zéro à la demande, gardé tant qu'Offline reste ouvert.
let vitStats = { max: 0, dist: 0, moving: 0, last: null, start: 0 };
const haversine = (a, b) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742e3 * Math.asin(Math.sqrt(x));
};
function vitFix(s) {
  if (s.lat == null || s.t == null) return;
  const st = vitStats, v = s.v != null ? s.v : 0;
  if (st.last && s.t <= st.last.t) return;
  if (!st.start) st.start = s.t;
  if (s.v != null && v > st.max && (s.acc == null || s.acc <= 50)) st.max = v;
  if (s.acc != null && s.acc > 30) return;
  if (st.last) {
    const d = haversine(st.last, s), dt = s.t - st.last.t;
    if (v >= 0.5 && dt < 30e3) { st.dist += d; st.moving += dt; }
  }
  st.last = { lat: s.lat, lon: s.lon, t: s.t };
}
function renderVitesse() {
  renderPage(t('Vitesse'), `<div class="vit">
    <div class="tool">${meter('vitm', 'vv', 'km/h', 'vsub')}</div>
    <div class="ustats">${uiStat(t('Maximum'), '—', { id: 'vmax' })}${uiStat(t('Moyenne'), '—', { id: 'vmoy', note: t('en mouvement') })}
      ${uiStat(t('Distance'), '—', { id: 'vdist' })}${uiStat(t('Temps'), '—', { id: 'vtemps', note: t('en mouvement') })}
      ${uiStat(t('Altitude'), '—', { id: 'valt' })}${uiStat(t('Précision GPS'), '—', { id: 'vacc' })}</div>
    <div class="actions"><button id="vz" class="btn">${icon('sync')}${t('Remettre à zéro')}</button></div>
  </div>`);
  $('#vz').onclick = () => { vitStats = { max: 0, dist: 0, moving: 0, last: null, start: 0 }; vitDraw(hudS); };
  if (window.Device) Device.keepAwake(true);
  if (window.Offline) Offline.start();
  vitDraw(hudS);
}
function vitDraw(s) {
  if (!$('#vv')) return;
  const st = vitStats, fix = s.lat != null;
  $('#vv').textContent = s.v != null ? (s.v * 3.6 < 10 ? num(s.v * 3.6, 1) : Math.round(s.v * 3.6)) : '—';
  $('#vsub').textContent = !fix ? (s.perm === false ? t('Position non autorisée') : t('Recherche GPS…'))
    : s.c != null ? t('Vers {dir} · {n}°', { dir: DIRS[Math.round(deg(s.c) / 22.5) % 16], n: deg(s.c) }) : '';
  $('#vacc').textContent = fix && s.acc != null ? `± ${Math.round(s.acc)} m` : '—';
  $('#vmax').textContent = st.max ? `${num(st.max * 3.6, 1)} km/h` : '—';
  meterSet('vitm', s.v != null ? s.v / Math.max(st.max, 10 / 3.6) : 0);
  $('#vmoy').textContent = st.moving > 5000 ? `${num(st.dist / (st.moving / 1000) * 3.6, 1)} km/h` : '—';
  $('#vdist').textContent = !st.start ? '—' : st.dist >= 1000 ? `${num(st.dist / 1000, 2)} km` : `${Math.round(st.dist)} m`;
  $('#vtemps').textContent = !st.start ? '—' : st.moving >= 60e3 ? fmtDur(st.moving) : `${Math.round(st.moving / 1000)} s`;
  $('#valt').textContent = fix && s.alt != null ? `${Math.round(s.alt)} m` : '—';
}
window.renderVitesse = renderVitesse; // page ouverte par app.js (TOOLS)
window.vitFix = vitFix; // chaque position reçue (hudSensors, hud.js)
window.vitDraw = vitDraw;
