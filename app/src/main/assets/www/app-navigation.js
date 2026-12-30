// ----- Géométrie -----
const R_EARTH = 6371008.8;
function distM(a, b) {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.sqrt(h));
}
function bearing(a, b) {
  const y = Math.sin((b.lon - a.lon) * RAD) * Math.cos(b.lat * RAD);
  const x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((b.lon - a.lon) * RAD);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}
// Rotation continue : l'aiguille prend le chemin le plus court, sans tour complet à 0° (k < 1 : lissée).
function turnTo(cur, target, k = 0.35) { return cur === null ? target : cur + k * ((((target - cur) % 360) + 540) % 360 - 180); }
const fmtDist = m => m >= 1000 ? `${num(m / 1000, m >= 10000 ? 1 : 2)} km` : `${Math.round(m)} m`;
const fmtClock = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
// Altitude barométrique (atmosphère standard) : seuls ses écarts servent, pour le dénivelé.
const baroAlt = p => 44330 * (1 - Math.pow(p / 1013.25, 0.1903));

// ----- Trace -----
// CSV écrit par TrackService : t,lat,lon,précision,altitude GPS,pression ; « P » sépare les segments.
function parseTrack(csv) {
  const segs = [[]];
  for (const l of (csv || '').split('\n')) {
    if (!l.trim()) continue;
    if (l.trim() === 'P') { if (segs[segs.length - 1].length) segs.push([]); continue; }
    const [t, lat, lon, acc, alt, p, sc] = l.split(',');
    segs[segs.length - 1].push({ t: +t, lat: +lat, lon: +lon, acc: +acc, alt: alt === '' ? null : +alt, p: p === '' || p == null ? null : +p, sc: sc === '' || sc == null ? null : +sc });
  }
  return segs.filter(s => s.length);
}
// Dénivelé : trois sources, de la plus fiable à la moins fiable.
// 1. Relief de l'IGN (dem), téléchargé à la fin de la rando : altitude du terrain, seuil 2 m.
// 2. Baromètre : écarts de pression, seuil 3 m.
// 3. GPS seul : altitude lissée sur 7 points (environ 30 s), seuil 10 m, car elle varie de 10 à 20 m.
function trackStats(segs, dem) {
  const pts = segs.flat();
  const st = { dist: 0, moving: 0, up: 0, down: 0, min: null, max: null, start: pts[0], end: pts[pts.length - 1], profile: [], src: '' };
  st.n = pts.length;
  // Pas : différence du compteur du téléphone entre le début et la fin de chaque segment.
  let steps = null;
  for (const seg of segs) {
    const c = seg.filter(p => p.sc != null);
    if (c.length > 1 && c[c.length - 1].sc >= c[0].sc) steps = (steps || 0) + c[c.length - 1].sc - c[0].sc;
  }
  st.steps = steps;
  if (!pts.length) return st;
  const baro = pts.every(p => p.p != null);
  st.src = dem ? 'ign' : baro ? 'baro' : 'gps';
  // Altitude affichée : GPS (absolue) recalée par le baromètre quand il existe.
  const offset = baro ? (pts.filter(p => p.alt != null).reduce((a, p, _, l) => a + (p.alt - baroAlt(p.p)) / l.length, 0)) : 0;
  let cum = 0;
  const series = [];
  for (const seg of segs) {
    const smooth = seg.map((p, i) => {
      if (baro) return baroAlt(p.p);
      const near = seg.slice(Math.max(0, i - 3), i + 4).map(q => q.alt).filter(a => a != null);
      return near.length ? near.reduce((x, y) => x + y, 0) / near.length : null;
    });
    for (let i = 0; i < seg.length; i++) {
      const p = seg[i];
      if (i) {
        const d = distM(seg[i - 1], p), dt = (p.t - seg[i - 1].t) / 1000;
        st.dist += d; cum += d;
        if (dt > 0 && dt < 120 && d / dt > 0.3) st.moving += dt * 1000;
      }
      if (smooth[i] != null) series.push([cum, smooth[i] + offset]);
    }
  }
  const prof = dem ? dem.cum.map((c, i) => [c, dem.z[i]]) : series;
  const thr = dem ? 2 : baro ? 3 : 10;
  let ref = null;
  for (const [, a] of prof) {
    st.min = st.min == null ? a : Math.min(st.min, a);
    st.max = st.max == null ? a : Math.max(st.max, a);
    if (ref == null) ref = a;
    else if (a - ref >= thr) { st.up += a - ref; ref = a; }
    else if (ref - a >= thr) { st.down += ref - a; ref = a; }
  }
  st.profile = prof;
  st.duration = st.end.t - st.start.t;
  return st;
}
// Échelle d'un graphique : valeurs haute et basse à gauche, début et fin dessous (baromètre, profil, Observatoire).
function axisWrap(svg, top, bottom, left, right) {
  return `<div class="spark-w"><div class="spark-y"><small>${top}</small><small>${bottom}</small></div><div class="spark-c">${svg}
    <div class="spark-x"><small>${left}</small><small>${right}</small></div></div></div>`;
}
let traceTimer = null;
const traceState = () => window.Track ? Track.state() : 'idle';
const traces = () => window.Track ? JSON.parse(Track.list()).sort((a, b) => b.start - a.start) : [];
const traceDate = tr => t('{date} à {heure}', { date: new Date(tr.start).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), heure: fmtTime(new Date(tr.start)) });
const traceName = tr => tr.name || t('Trace du {date}', { date: traceDate(tr) });
// Nom proposé à la fin : date complète du départ, précédée de « Vers <lieu> » si la trace a été lancée depuis la carte.
function defaultTraceName() {
  const tr = { start: (parseTrack(Track.points('')).flat()[0] || {}).t || Date.now(), name: '' };
  const goal = store.get('traceGoal', '');
  return goal ? t('Vers {lieu}, le {date}', { lieu: goal, date: traceDate(tr) }) : traceName(tr);
}
// ----- Mes points et Navigation (ex-Aller vers) -----
// Points enregistrés : [{ id, name, lat, lon, addr }].
const points = () => store.get('points', []);
// Dernière position connue. Les autres fichiers la lisent, mais ne la changent que par lastFixSet (ESLint le vérifie).
let lastFix = null, geoFor = null;
function lastFixSet(p) { lastFix = p; }
window.onGeo = r => {
  if (location.hash.startsWith('#/urgence')) return urgGeo(r);
  if (!location.hash.startsWith('#/points') || !window.renderPoints) return;
  if (r.error || !r.features) { if ($('#pres')) $('#pres').innerHTML = `<p class="wx-err">${t('Pas de connexion')}</p>`; if (geoFor !== 'search') renderPoints(); return; }
  if (geoFor === 'search') {
    $('#pres').innerHTML = r.features.length ? r.features.map((f, i) => `<button class="todo ev" data-g="${i}"><span><b>${escapeHtml(f.properties.label)}</b>
      <small>${f.geometry.coordinates[1].toFixed(5)}, ${f.geometry.coordinates[0].toFixed(5)}</small></span></button>`).join('') : `<p class="empty">${t('Aucune adresse trouvée')}</p>`;
    document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      const f = r.features[+b.dataset.g];
      store.set('points', [{ id: Date.now().toString(36), name: f.properties.label, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], addr: f.properties.label }, ...points()]);
      renderPoints();
    });
  } else {
    const f = r.features[0];
    store.set('points', points().map(p => p.id === geoFor ? { ...p, addr: f ? f.properties.label : t('Adresse introuvable') } : p));
    renderPoints();
  }
};
// Vitesse de montée (m/h, sur 3 minutes) et pente (%, sur les 60 derniers mètres parcourus), d'après le baromètre
// quand il existe (bien plus fin), sinon l'altitude GPS. Les extrémités sont moyennées sur 3 mesures.
function climbTracker() {
  const buf = [];
  // Cumul de montée et de descente depuis le début : altitude lissée, seuil de 3 m (baromètre) ou 10 m (GPS).
  let sm = null, ref = null, up = 0, down = 0;
  const avg = (i, j) => { const l = buf.slice(Math.max(0, i), j + 1); return l.reduce((x, y) => x + y.a, 0) / l.length; };
  return {
    push(s, t = Date.now()) {
      if (s.lat == null) return;
      const a = s.pr ? baroAlt(s.pr) : s.alt;
      if (a == null) return;
      const last = buf[buf.length - 1];
      if (last && t - last.t < 2000) return;
      buf.push({ t, lat: s.lat, lon: s.lon, a });
      sm = sm == null ? a : sm * 0.7 + a * 0.3;
      const thr = s.pr ? 3 : 10;
      if (ref == null) ref = sm;
      else if (sm - ref >= thr) { up += sm - ref; ref = sm; }
      else if (ref - sm >= thr) { down += ref - sm; ref = sm; }
      while (buf.length && t - buf[0].t > 600e3) buf.shift();
    },
    gain: () => [up, down],
    rate() {
      const n = buf.length - 1;
      if (n < 3) return null;
      const o = buf.findIndex(x => buf[n].t - x.t <= 180e3);
      if (o < 0 || buf[n].t - buf[o].t < 60e3) return null;
      return (avg(n - 2, n) - avg(o, o + 2)) / ((buf[n].t - buf[o].t) / 3600e3);
    },
    slope() {
      const n = buf.length - 1;
      let d = 0;
      for (let i = n; i > 0; i--) {
        d += distM(buf[i - 1], buf[i]);
        if (d >= 60) return (avg(n - 2, n) - avg(i - 3, i - 1)) / d * 100;
      }
      return null;
    },
  };
}
const fmtRate = r => r == null ? '—' : `${r >= 0 ? '+' : '−'}${Math.abs(Math.round(r / 10) * 10)} m/h`;
const fmtSlope = p => p == null ? '—' : `${p >= 0 ? '+' : '−'}${t('{n} %', { n: Math.abs(Math.round(p)) })}`;
