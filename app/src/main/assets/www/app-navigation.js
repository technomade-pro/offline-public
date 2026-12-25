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
// Points espacés régulièrement (500 au plus) pour demander l'altitude du terrain à l'IGN.
function demSample(segs) {
  const out = [];
  let cum = 0, total = 0;
  segs.forEach(s => s.forEach((p, i) => { if (i) total += distM(s[i - 1], p); }));
  const step = Math.max(10, total / 499);
  let next = 0;
  segs.forEach(s => s.forEach((p, i) => {
    if (i) cum += distM(s[i - 1], p);
    if (cum >= next) { out.push({ lat: p.lat, lon: p.lon, cum }); next = cum + step; }
  }));
  return out;
}
// Échelle d'un graphique : valeurs haute et basse à gauche, début et fin dessous (baromètre, profil, Observatoire).
function axisWrap(svg, top, bottom, left, right) {
  return `<div class="spark-w"><div class="spark-y"><small>${top}</small><small>${bottom}</small></div><div class="spark-c">${svg}
    <div class="spark-x"><small>${left}</small><small>${right}</small></div></div></div>`;
}
function shapeSvg(segs) {
  const pts = segs.flat();
  if (pts.length < 2) return '';
  const lat0 = pts[0].lat * RAD;
  const xy = p => [p.lon * Math.cos(lat0), -p.lat];
  const all = pts.map(xy), xs = all.map(a => a[0]), ys = all.map(a => a[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1e-6, W = 300, H = 220, pad = 14;
  const k = Math.min((W - 2 * pad) / ((maxX - minX) || span), (H - 2 * pad) / ((maxY - minY) || span));
  const ox = (W - (maxX - minX) * k) / 2, oy = (H - (maxY - minY) * k) / 2;
  const proj = p => { const [x, y] = xy(p); return [(ox + (x - minX) * k).toFixed(1), (oy + (y - minY) * k).toFixed(1)]; };
  const lines = segs.map(s => `<polyline points="${s.map(p => proj(p).join(',')).join(' ')}"/>`).join('');
  const [sx, sy] = proj(pts[0]), [ex, ey] = proj(pts[pts.length - 1]);
  return `<svg class="shape" viewBox="0 0 ${W} ${H}"><g class="trk">${lines}</g>
    <circle class="st" cx="${sx}" cy="${sy}" r="6"/><circle class="en" cx="${ex}" cy="${ey}" r="6"/>
    <path class="north" d="M${W - 16} 10 l6 14 h-12z"/><text x="${W - 16}" y="36" class="nl">N</text></svg>`;
}
function profileSvg(profile) {
  if (profile.length < 2) return '';
  const W = 300, H = 90, maxD = profile[profile.length - 1][0] || 1;
  const alts = profile.map(p => p[1]), lo = Math.min(...alts), hi = Math.max(...alts), r = Math.max(hi - lo, 10);
  const pts = profile.map(([d, a]) => `${(d / maxD * W).toFixed(1)},${(H - (a - lo) / r * (H - 8) - 4).toFixed(1)}`).join(' ');
  const km = maxD >= 1000 ? `${num(maxD / 1000, maxD >= 10000 ? 0 : 1)} km` : `${Math.round(maxD)} m`;
  return axisWrap(`<svg class="prof" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polygon points="0,${H} ${pts} ${W},${H}"/><polyline points="${pts}"/></svg>`,
    `${Math.round(lo + r)} m`, `${Math.round(lo)} m`, '0', km);
}
function statsGrid(st, live, extra = []) {
  const cells = [
    [t('Distance'), fmtDist(st.dist)], [t('Durée'), st.duration ? fmtClock(st.duration) : '0:00:00'],
    [t('En mouvement'), fmtClock(st.moving)], [t('Vitesse moyenne'), st.moving > 0 ? `${num(st.dist / (st.moving / 1000) * 3.6, 1)} km/h` : '—'],
    [t('Dénivelé +'), `${Math.round(st.up)} m`], [t('Dénivelé −'), `${Math.round(st.down)} m`],
    ...(live ? [[t('Altitude'), st.profile.length ? `${Math.round(st.profile[st.profile.length - 1][1])} m` : '—']] : [[t('Altitude min / max'), st.min == null ? '—' : `${Math.round(st.min)} / ${Math.round(st.max)} m`]]),
    [t('Pas'), st.steps == null ? '—' : st.steps.toLocaleString(LOCALE)],
    ...extra,
  ];
  return `<div class="stats">${cells.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('')}</div>`;
}
function toGpx(name, segs) {
  const esc = s => s.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Offline" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>${esc(name)}</name>\n${segs.map(s =>
    `<trkseg>\n${s.map(p => `<trkpt lat="${p.lat}" lon="${p.lon}">${p.alt != null ? `<ele>${p.alt}</ele>` : ''}<time>${new Date(p.t).toISOString()}</time></trkpt>`).join('\n')}\n</trkseg>`).join('\n')}\n</trk>\n</gpx>\n`;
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
function renderTrace() {
  const id = new URLSearchParams(location.hash.split('?')[1] || '').get('id');
  if (id) return renderTraceSummary(id);
  const state = window.Track ? Track.state() : 'idle';
  if (state === 'idle') {
    const list = traces();
    renderPage(t('Trace'), `<div class="notes"><button class="btn solid wide" id="tgo">${t('Démarrer')}</button>
      <p class="wx-err" id="tperm" hidden>${t('Position non autorisée')}</p>
      ${list.length ? `<h2 class="wx-h">${t('Historique')}</h2><div class="plist places">${list.map(x => goRow({ data: { tr: x.id }, href: `#/suivre?t=${x.id}`, aria: t('Suivre {nom}', { nom: traceName(x) }),
      html: `<b>${escapeHtml(traceName(x))}</b><small>${t('{date} à {heure}', { date: new Date(x.start).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), heure: fmtTime(new Date(x.start)) })}</small>` })).join('')}</div>` : ''}</div>`);
    document.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => {
      const tr = list.find(x => String(x.id) === b.dataset.tr);
      actionSheet(traceName(tr), [[t('Fiche'), 'info', () => { location.hash = `#/trace?id=${tr.id}`; }], [t('Suivre'), 'route', () => { location.hash = `#/suivre?t=${tr.id}`; }], [t('Suivre à l’envers'), 'swap', () => { location.hash = `#/suivre?t=${tr.id}&r=1`; }]]);
    });
    $('#tgo').onclick = () => {
      if (!window.Track) return;
      store.set('traceGoal', '');
      if (Track.start()) setTimeout(renderTrace, 300);
      else window.onTrackPermission = () => { if (Track.start()) setTimeout(renderTrace, 300); else $('#tperm').hidden = false; };
    };
    return;
  }
  renderPage(t('Trace en cours'), `<div class="notes"><div id="tlive"></div><div id="tshape"></div>
    ${carteAny() ? `<a class="btn wide" href="#/map?trace=live">${t('Voir sur la carte')}</a>` : ''}
    <div class="actions"><button class="btn" id="tpause">${state === 'pause' ? t('Reprendre') : t('Pause')}</button><button class="btn solid" id="tend">${t('Terminer')}</button></div>
    <div id="tfinish" hidden><input id="tname" class="field-area" placeholder="${t('Nom de la trace')}" value="${escapeHtml(defaultTraceName())}">
      <div class="actions"><button class="btn solid" id="tsave">${t('Enregistrer')}</button><button class="btn" id="tback">${t('Continuer')}</button></div></div></div>`);
  const draw = () => {
    if (!$('#tlive')) return;
    const segs = parseTrack(Track.points(''));
    const st = trackStats(segs);
    // Vitesse de montée et pente des dernières minutes, d'après les points enregistrés (baromètre ou GPS).
    const cl = climbTracker();
    for (const p of segs.flat().slice(-300)) cl.push({ lat: p.lat, lon: p.lon, pr: p.p, alt: p.alt }, p.t);
    const extra = state === 'pause' ? [] : [[t('Montée'), fmtRate(cl.rate())], [t('Pente'), fmtSlope(cl.slope())]];
    $('#tlive').innerHTML = `${state === 'pause' ? `<p class="cal">${t('En pause')}</p>` : ''}${statsGrid(st, true, extra)}${segs.flat().length ? '' : `<p class="empty">${t('Recherche GPS…')}</p>`}`;
  };
  // Mini-carte (2.0.9) : lancée dès qu'il y a deux points ; tant qu'elle n'est pas là, le dessin.
  let mini = null, miniTry = false;
  const shape = segs => {
    if (mini) return mini.maj();
    if ($('#tshape')) $('#tshape').innerHTML = shapeSvg(segs);
    if (!miniTry && segs.flat().length > 1) { miniTry = true; carteMini($('#tshape'), 'live').then(x => { mini = x; }); }
  };
  const draw0 = draw;
  const drawAll = () => { draw0(); if ($('#tshape')) shape(parseTrack(Track.points(''))); };
  drawAll();
  traceTimer = setInterval(drawAll, 3000);
  $('#tpause').onclick = () => { if (state === 'pause') Track.resume(); else Track.pause(); setTimeout(renderTrace, 200); };
  $('#tend').onclick = () => { $('#tfinish').hidden = false; $('#tend').hidden = true; $('#tname').focus(); };
  $('#tback').onclick = () => { $('#tfinish').hidden = true; $('#tend').hidden = false; };
  $('#tsave').onclick = () => {
    $('#tsave').disabled = true;
    clearInterval(traceTimer);
    const nid = Track.stop($('#tname').value.trim());
    store.set('traceGoal', '');
    toast(nid ? t('Trace enregistrée') : t('Aucun point : trace non enregistrée'), !!nid);
    if (nid) location.hash = `#/trace?id=${nid}`;
    else renderTrace();
  };
}
function renderTraceSummary(id) {
  const tr = traces().find(x => x.id === id);
  if (!tr) { location.replace('#/trace'); return; }
  const segs = parseTrack(Track.points(id)), dem = store.get('dem_' + id, null), st = trackStats(segs, dem);
  const SRC = { ign: t('Dénivelé : relief de l\'IGN'), baro: t('Dénivelé : baromètre'), gps: t('Dénivelé : GPS, approximatif') };
  renderPage(traceName(tr), `<div class="notes">
    <input id="trename" class="field-area" placeholder="${t('Nom de la trace')}" value="${escapeHtml(tr.name || '')}">
    <p class="hsub">${traceDate(tr)}</p>
    ${statsGrid(st, false)}
    <p class="hsub" id="tsrc">${SRC[st.src] || ''}</p>
    ${dem ? '' : `<button class="btn" id="tdem">${t('Corriger le dénivelé avec le relief IGN')}</button>`}
    <div id="tshape">${shapeSvg(segs)}</div>${profileSvg(st.profile)}
    ${carteAny() ? `<a class="btn wide" href="#/map?trace=${id}">${t('Voir sur la carte')}</a>` : ''}
    <div class="actions"><a class="btn solid" href="#/suivre?t=${id}">${t('Suivre la trace')}</a><a class="btn" href="#/suivre?t=${id}&r=1">${t('Suivre à l\'envers')}</a></div>
    <div class="actions"><a class="btn" href="#/aller?t=${id}&p=start">${t('Aller au départ')}</a><a class="btn" href="#/aller?t=${id}&p=end">${t('Aller à l\'arrivée')}</a></div>
    <div class="actions"><button class="btn" id="tgpx">${t('Exporter GPX')}</button><button class="btn" id="tdel">${t('Supprimer')}</button></div></div>`);
  carteMini($('#tshape'), id);
  $('#trename').oninput = () => { Track.rename(id, $('#trename').value.trim()); $('#title').textContent = $('#trename').value.trim() || traceName({ ...tr, name: '' }); };
  $('#tgpx').onclick = () => Track.share($('#trename').value || 'trace', toGpx($('#trename').value || t('Trace'), segs));
  armDelete($('#tdel'), t('Supprimer'), () => { Track.remove(id); store.set('dem_' + id, null); if (history.length > 1) history.back(); else location.replace('#/trace'); });
  // Altitude du terrain demandée à l'IGN : automatiquement une fois après la rando, puis à la demande.
  const askDem = () => {
    if (!window.Geo || segs.flat().length < 2) return;
    const sm = demSample(segs);
    window.onElev = r => {
      if (!location.hash.startsWith('#/trace?id=' + id)) return;
      const z = r.elevations;
      if (!z || z.length !== sm.length || z.some(v => v < -1000)) {
        if ($('#tsrc')) $('#tsrc').textContent = r.error ? t('Pas de connexion : dénivelé non corrigé') : t('Relief IGN indisponible ici (France uniquement)');
        if ($('#tdem')) $('#tdem').disabled = false;
        return;
      }
      store.set('dem_' + id, { cum: sm.map(p => p.cum), z });
      renderTraceSummary(id);
    };
    if ($('#tdem')) $('#tdem').disabled = true;
    $('#tsrc').textContent = t('Correction du dénivelé…');
    Geo.elevations(sm.map(p => p.lon.toFixed(6)).join('|'), sm.map(p => p.lat.toFixed(6)).join('|'));
  };
  if ($('#tdem')) $('#tdem').onclick = askDem;
  if (!dem && !store.get('demTried_' + id, false)) { store.set('demTried_' + id, true); askDem(); }
}

// ----- Mes points et Navigation (ex-Aller vers) -----
// Points enregistrés : [{ id, name, lat, lon, addr }].
const points = () => store.get('points', []);
function parseCoords(s) {
  const m = s.replace(/,(?=\d)/g, '.').match(/(-?\d+(?:\.\d+)?)[^\d-]+(-?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const lat = +m[1], lon = +m[2];
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
let lastFix = null, geoFor = null;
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
  onFix = s => { if (s.lat != null) lastFix = { lat: s.lat, lon: s.lon }; };
  if (window.Offline) Offline.start();
}
window.onGeo = r => {
  if (location.hash.startsWith('#/urgence')) return urgGeo(r);
  if (!location.hash.startsWith('#/points')) return;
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
function targetFromHash() {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  if (q.get('t')) {
    const tr = traces().find(x => x.id === q.get('t'));
    if (!tr) return null;
    const pts = parseTrack(Track.points(tr.id)).flat();
    if (!pts.length) return null;
    const p = q.get('p') === 'end' ? pts[pts.length - 1] : pts[0];
    return { name: q.get('p') === 'end' ? t('Arrivée · {nom}', { nom: traceName(tr) }) : t('Départ · {nom}', { nom: traceName(tr) }), lat: p.lat, lon: p.lon, alt: traceEndAlt(tr.id, q.get('p') === 'end') };
  }
  if (q.get('pt')) { const p = points().find(x => x.id === q.get('pt')); return p ? { name: p.name, lat: p.lat, lon: p.lon } : null; }
  if (q.get('lat') && q.get('lon')) return { name: q.get('n') || t('Destination'), lat: +q.get('lat'), lon: +q.get('lon') };
  return null;
}
// ----- Navigation : calculs communs (Navigation, Suivre la trace, Trace) -----
// Temps de marche selon la norme DIN 33466 (reprise par les clubs alpins) : 4 km/h à plat, 300 m/h en montée,
// 500 m/h en descente ; au plus long des deux temps (horizontal, vertical) on ajoute la moitié du plus court.
function walkTime(dist, up, down) {
  const th = dist / 4000, tv = up / 300 + down / 500;
  return (Math.max(th, tv) + Math.min(th, tv) / 2) * 3600e3;
}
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
// Soleil : coucher du jour, ou lever (avant l'aube, ou le lendemain une fois la nuit tombée).
function sunCell(now, lat, lon) {
  const sun = sunTimes(new Date(now), lat, lon).sun;
  if (!Array.isArray(sun)) return [t('Soleil'), '—'];
  const [rise, set] = sun;
  if (now < rise.getTime()) return [t('Lever'), fmtTime(rise)];
  if (now < set.getTime()) return [t('Coucher'), fmtTime(set)];
  const n = sunTimes(new Date(now + 864e5), lat, lon).sun;
  return Array.isArray(n) ? [t('Lever'), fmtTime(n[0])] : [t('Soleil'), '—'];
}
// Dénivelé positif et négatif d'un profil [[distance, altitude]], avec le seuil anti-bruit de la page Trace.
function profileUpDown(prof, thr) {
  let up = 0, down = 0, ref = null;
  for (const [, a] of prof) {
    if (ref == null) ref = a;
    else if (a - ref >= thr) { up += a - ref; ref = a; }
    else if (ref - a >= thr) { down += ref - a; ref = a; }
  }
  return [up, down];
}
// Trace à suivre : points dans le sens choisi, distances cumulées, profil d'altitude dans le même sens.
function routeOf(id, rev) {
  const segs = parseTrack(Track.points(id)), st = trackStats(segs, store.get('dem_' + id, null));
  let pts = segs.flat().map(p => ({ lat: p.lat, lon: p.lon }));
  let prof = st.profile.slice();
  if (rev) { pts.reverse(); prof = prof.reverse().map(([c, a]) => [st.dist - c, a]); }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + distM(pts[i - 1], pts[i]));
  return { pts, cum, total: cum[cum.length - 1] || 0, prof, thr: st.src === 'ign' ? 2 : st.src === 'baro' ? 3 : 10 };
}
// Projection de la position sur la trace : écart (m) et distance déjà parcourue le long de la trace (m).
// Près de la dernière position connue d'abord (traces en aller-retour : on ne saute pas sur le chemin du retour).
function routeProject(R, me, near) {
  const kx = Math.cos(me.lat * RAD) * 111320, ky = 110540;
  let best = null, bestNear = null;
  for (let i = 0; i < R.pts.length - 1; i++) {
    const a = R.pts[i], b = R.pts[i + 1];
    const ax = (a.lon - me.lon) * kx, ay = (a.lat - me.lat) * ky, dx = (b.lon - a.lon) * kx, dy = (b.lat - a.lat) * ky;
    const l2 = dx * dx + dy * dy, t = l2 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / l2)) : 0;
    const d = Math.hypot(ax + t * dx, ay + t * dy), along = R.cum[i] + t * (R.cum[i + 1] - R.cum[i]);
    const c = { d, along };
    if (!best || d < best.d) best = c;
    if (near != null && along >= near - 150 && along <= near + 1500 && (!bestNear || d < bestNear.d)) bestNear = c;
  }
  if (!best) return { d: R.pts.length ? distM(me, R.pts[0]) : 0, along: 0 };
  return bestNear && bestNear.d < best.d + 40 ? bestNear : best;
}
// Point de la trace à une distance donnée depuis le début (sens choisi).
function routeAt(R, along) {
  const n = R.pts.length;
  if (!n) return null;
  if (along <= 0) return R.pts[0];
  if (along >= R.total) return R.pts[n - 1];
  let i = 1;
  while (i < n - 1 && R.cum[i] < along) i++;
  const a = R.pts[i - 1], b = R.pts[i], f = (along - R.cum[i - 1]) / ((R.cum[i] - R.cum[i - 1]) || 1);
  return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f };
}
// Altitude d'un point d'une trace (départ ou arrivée), pour le dénivelé jusqu'à la destination.
function traceEndAlt(id, end) {
  const prof = trackStats(parseTrack(Track.points(id)), store.get('dem_' + id, null)).profile;
  return prof.length ? prof[end ? prof.length - 1 : 0][1] : null;
}
// Cadran commun (rose qui garde le nord au nord, repère et flèche vers la cible) et cases d'informations.
function navDial() {
  return roseSvg('<g id="gtgt"><circle class="tgt" cy="-92" r="6"/></g>', '<g id="garrow"><path class="garrow" d="M0 -52 L27 24 L0 9 L-27 24 Z"/></g>');
}
function navTurn(nav, head, b) {
  if (head != null) {
    // Attributs SVG plutôt que transformations CSS animées : la WebView déformait la flèche (1.66).
    nav.rotG = turnTo(nav.rotG, b - head, 1);
    nav.rotR = turnTo(nav.rotR, -head, 1);
    $('#garrow').setAttribute('transform', `rotate(${nav.rotG})`);
    $('#rose').setAttribute('transform', `rotate(${nav.rotR})`);
  }
  $('#gtgt').setAttribute('transform', `rotate(${b})`);
}
// Temps en mouvement et distance parcourue depuis l'ouverture de la page, pour la vitesse moyenne hors arrêts.
function navSpeed(nav, s) {
  const t = Date.now(), dt = nav.last ? (t - nav.last) / 1000 : 0;
  nav.last = t;
  if (s.v != null && s.v >= 1 && dt > 0 && dt < 10) { nav.mt = (nav.mt || 0) + dt; nav.md = (nav.md || 0) + s.v * dt; }
}
// Mode de déplacement choisi sur l'écran de guidage ou de suivi, gardé d'une fois sur l'autre.
const NAV_MODES = [['pied', 'walk', 'À pied'], ['velo', 'bike', 'À vélo'], ['voiture', 'car', 'En voiture']];
const navMode = () => store.get('navMode', 'pied');
const navModes = () => `<span class="nmodes">${NAV_MODES.map(([m, ic, l]) => `<button class="nmode${m === navMode() ? ' on' : ''}" data-m="${m}" aria-label="${t(l)}">${icon(ic)}</button>`).join('')}</span>`;
function navModeBind(nav) {
  document.querySelectorAll('.nmode').forEach(b => b.onclick = () => {
    store.set('navMode', b.dataset.m);
    document.querySelectorAll('.nmode').forEach(x => x.classList.toggle('on', x === b));
    // La moyenne repart de zéro : celle d'un autre mode ne vaut plus. Les cases se recalculent à la position suivante.
    nav.mt = 0; nav.md = 0; nav.at = 0;
    if (window.Follow) Follow.setMode(b.dataset.m);
  });
}
// Durée restante selon le mode. À pied : temps de marche (DIN 33466). À vélo et en voiture : vitesse moyenne mesurée
// après 2 minutes en mouvement, sinon 15 ou 50 km/h. En voiture à vol d'oiseau, la route est comptée 30 % plus longue.
function navEta(nav, dist, up, down, crow) {
  const m = navMode();
  if (m === 'pied') return walkTime(dist, up, down);
  const avg = nav.mt >= 120 ? nav.md / nav.mt : (m === 'velo' ? 15 : 50) / 3.6;
  return dist * (crow && m === 'voiture' ? 1.3 : 1) / avg * 1000;
}
const navHead = s => s.c != null ? s.c : s.h == null ? null : s.d != null ? s.h + s.d : s.h;
const fmtCap = h => h == null ? '—' : `${deg(h)}° ${DIRS[Math.round(deg(h) / 22.5) % 16]}`;
const navCells = cells => cells.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('');

function renderGoto() {
  const tg = targetFromHash();
  if (!tg) { location.replace('#/points'); return; }
  // Trace déjà en cours : signalée en haut de la page, avec le lieu vers lequel elle a été lancée.
  const st = traceState(), goal = store.get('traceGoal', ''), sameGoal = goal && goal === tg.name;
  const running = st !== 'idle' ? `<div class="notice"><p><b>${st === 'pause' ? t('Trace en pause') : t('Trace en cours')}</b>${goal && !sameGoal ? ` · ${t('vers {lieu}', { lieu: escapeHtml(goal) })}` : ''}</p>
      <div class="actions">${sameGoal ? '' : `<button class="btn solid" id="gnew">${t('Terminer et tracer vers ce lieu')}</button>`}<a class="btn" href="#/trace">${t('Voir la trace')}</a></div></div>` : '';
  renderPage(t('Guidage'), `<div class="tool goto">${running}
    <div class="goto-head"><p class="goto-name">${escapeHtml(tg.name)}</p>${navModes()}</div>
    <div class="goto-main"><div class="goto-dial">${navDial()}</div>
    <div class="goto-info"><p class="hdg"><b id="gdist">—</b></p><p class="hsub" id="gdir"></p><p class="hsub" id="gpos"></p>
    <div class="stats gstats" id="gstats"></div>
    <div class="actions"><a class="btn" href="geo:${tg.lat},${tg.lon}?z=16&q=${tg.lat},${tg.lon}(${encodeURIComponent(tg.name)})">${t('Itinéraire CoMaps')}</a>
    ${st === 'idle' ? `<button class="btn solid" id="gtrace">${t('Démarrer une trace')}</button>` : ''}</div></div></div></div>`);
  // Démarrer une trace vers cette destination ; si une trace tourne déjà, la terminer (enregistrée) et en démarrer une nouvelle.
  const startToward = () => {
    store.set('traceGoal', tg.name);
    if (Track.start()) setTimeout(renderGoto, 300);
    else window.onTrackPermission = () => { if (Track.start()) setTimeout(renderGoto, 300); };
  };
  if ($('#gtrace')) $('#gtrace').onclick = () => { if (window.Track) startToward(); };
  if ($('#gnew')) $('#gnew').onclick = () => {
    $('#gnew').disabled = true;
    const ok = !!Track.stop(defaultTraceName());
    toast(ok ? t('Trace enregistrée') : t('Aucun point : trace non enregistrée'), ok);
    setTimeout(startToward, 400);
  };
  toast(t('Distance à vol d\x27oiseau'));
  const nav = { rotG: null, rotR: null, at: 0 }, climb = climbTracker();
  navModeBind(nav);
  // L'écran reste allumé tant que le guidage est affiché ; stopTools le libère en quittant la page.
  if (window.Device) Device.keepAwake(true);
  onFix = s => {
    if (s.lat == null) { $('#gdist').textContent = s.perm === false ? t('Position non autorisée') : t('Recherche GPS…'); return; }
    const me = { lat: s.lat, lon: s.lon }, d = distM(me, tg), b = bearing(me, tg);
    $('#gdist').textContent = d < 15 ? t('Arrivé') : fmtDist(d);
    // En mouvement : cap de déplacement du GPS (s.c), qui ne dépend ni de la boussole ni de la tenue du téléphone.
    const head = navHead(s);
    $('#gdir').textContent = `${t('Direction {n}° {dir}', { n: Math.round(b), dir: DIRS[Math.round(b / 22.5) % 16] })}${head != null ? ` · ${t('cap {cap}', { cap: fmtCap(head) })}${s.c != null ? ' (GPS)' : ''}` : ''}`;
    $('#gpos').textContent = `${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}${s.acc ? ` · ± ${Math.round(s.acc)} m` : ''}`;
    navTurn(nav, head, b);
    navSpeed(nav, s);
    climb.push(s);
    const now = Date.now();
    if (now - nav.at < 1000) return;
    nav.at = now;
    // Dénivelé jusqu'à la destination, quand son altitude est connue (départ ou arrivée d'une trace).
    const dz = tg.alt != null && s.alt != null ? tg.alt - s.alt : null;
    const eta = d < 15 ? null : navEta(nav, d, Math.max(0, dz || 0), Math.max(0, -(dz || 0)), true);
    $('#gstats').innerHTML = navCells([
      [t('Vitesse'), s.v != null ? `${Math.round(s.v * 3.6)} km/h` : '—'],
      [t('Arrivée'), eta ? fmtTime(new Date(now + eta)) : '—'],
      [t('Durée'), eta ? fmtDur(eta) : '—'],
      ['D+', `${Math.round(climb.gain()[0])} m`],
      ['D−', `${Math.round(climb.gain()[1])} m`],
      [t('Altitude'), s.alt != null ? `${Math.round(s.alt)} m` : '—'],
      [t('Montée'), fmtRate(climb.rate())],
      [t('Pente'), fmtSlope(climb.slope())],
      sunCell(now, s.lat, s.lon),
    ]);
  };
  if (window.Offline) Offline.start();
}

// ----- Suivre la trace -----
// Refaire le chemin d'une trace enregistrée, dans un sens ou dans l'autre. La flèche vise un point du chemin
// un peu devant soi (30 m à pied, 50 m à vélo, 80 m en voiture) ; hors de la trace, elle ramène au point le plus proche.
// Les alertes (sortie et retour sur la trace, kilomètres, arrivée) viennent de FollowService.java, écran éteint compris.
// Limite de sortie selon le mode : en voiture, les points de la trace sont plus espacés.
const offLimit = (m, acc) => ({ pied: 40, velo: 60, voiture: 100 }[m]) + Math.max(0, (acc || 0) - 10);
function followShape(R) {
  if (R.pts.length < 2) return { svg: '', proj: () => [0, 0] };
  const lat0 = R.pts[0].lat * RAD, xy = p => [p.lon * Math.cos(lat0), -p.lat];
  const all = R.pts.map(xy), xs = all.map(a => a[0]), ys = all.map(a => a[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const k = 160 / Math.max(maxX - minX, maxY - minY, 1e-6), ox = (200 - (maxX - minX) * k) / 2, oy = (200 - (maxY - minY) * k) / 2;
  const proj = p => { const [x, y] = xy(p); return [ox + (x - minX) * k, oy + (y - minY) * k]; };
  const [sx, sy] = proj(R.pts[0]), [ex, ey] = proj(R.pts[R.pts.length - 1]);
  return { proj, svg: `<svg class="fshape" viewBox="0 0 200 200"><polyline class="ftrk" points="${R.pts.map(p => proj(p).map(v => v.toFixed(1)).join(',')).join(' ')}"/>
    <circle class="st" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="5"/><circle class="en" cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="5"/>
    <circle id="fme" class="fme" r="6" cx="-20" cy="-20"/><path class="north" d="M188 6 l5 12 h-10z"/></svg>` };
}
function renderFollow() {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  // Ouverture depuis la notification du suivi (#/suivre seul) : la trace suivie est gardée dans « follow ».
  const fol = store.get('follow', null);
  if (!q.get('t') && fol) { location.replace(`#/suivre?t=${fol.t}${fol.r ? '&r=1' : ''}`); return; }
  const tr = traces().find(x => x.id === q.get('t')), rev = q.get('r') === '1';
  if (!tr || !window.Track) { location.replace('#/trace'); return; }
  const R = routeOf(tr.id, rev);
  if (R.pts.length < 2) { location.replace(`#/trace?id=${tr.id}`); return; }
  const shape = followShape(R), st = traceState();
  renderPage(t('Suivre la trace'), `<div class="tool goto follow">
    <div class="goto-head"><p class="goto-name">${escapeHtml(traceName(tr))}${rev ? ` · ${t('sens inverse')}` : ''}</p>${navModes()}</div>
    <div class="goto-main"><div class="goto-dial" id="fdial">${navDial()}${shape.svg}</div>
    <div class="goto-info"><p class="foff" id="foff" hidden></p><p class="hdg"><b id="gdist">—</b></p><p class="hsub" id="gdir"></p><p class="hsub" id="gpos"></p>
    <div class="stats gstats" id="gstats"></div>
    ${carteAny() ? `<a class="btn wide" href="#/map?trace=${tr.id}">${t('Voir sur la carte')}</a>` : ''}<div class="actions"><button class="btn" id="fstop">${t('Arrêter le suivi')}</button>${st === 'idle' ? `<button class="btn solid" id="ftrace">${t('Enregistrer le trajet')}</button>` : `<a class="btn" href="#/trace">${t('Voir la trace')}</a>`}</div></div></div></div>`);
  // Un appui sur le cadran montre la forme de la trace avec sa position, un autre revient à la rose.
  $('#fdial').onclick = () => $('#fdial').classList.toggle('shape-on');
  store.set('follow', { t: tr.id, r: rev ? 1 : 0 });
  if (window.Follow) Follow.setMode(navMode());
  if (window.Follow) Follow.start(JSON.stringify(R.pts.map(p => [+p.lat.toFixed(6), +p.lon.toFixed(6)])), rev ? t('{nom} (sens inverse)', { nom: traceName(tr) }) : traceName(tr));
  $('#fstop').onclick = () => {
    if (window.Follow) Follow.stop();
    store.set('follow', null);
    // La fiche remplace la page de suivi dans l'historique : le retour arrière ne relance pas le suivi (1.75).
    location.replace(`#/trace?id=${tr.id}`);
  };
  if ($('#ftrace')) $('#ftrace').onclick = () => {
    store.set('traceGoal', traceName(tr));
    if (Track.start()) setTimeout(renderFollow, 300);
    else window.onTrackPermission = () => { if (Track.start()) setTimeout(renderFollow, 300); };
  };
  const nav = { rotG: null, rotR: null, at: 0 }, climb = climbTracker();
  navModeBind(nav);
  // L'écran reste allumé tant que le guidage est affiché ; stopTools le libère en quittant la page.
  if (window.Device) Device.keepAwake(true);
  let along = null, off = false;
  onFix = s => {
    if (s.lat == null) { $('#gdist').textContent = s.perm === false ? t('Position non autorisée') : t('Recherche GPS…'); return; }
    const me = { lat: s.lat, lon: s.lon };
    navSpeed(nav, s);
    climb.push(s);
    const pr = routeProject(R, me, along), lim = offLimit(navMode(), s.acc);
    along = pr.along;
    // Hystérésis : on sort au-delà de la limite, on revient en deçà de 60 % de la limite.
    off = off ? pr.d > lim * 0.6 : pr.d > lim;
    const target = off ? routeAt(R, along) : routeAt(R, Math.min(R.total, along + { pied: 30, velo: 50, voiture: 80 }[navMode()]));
    const head = navHead(s), b = bearing(me, target), left = Math.max(0, R.total - along);
    navTurn(nav, head, b);
    $('#foff').hidden = !off;
    if (off) $('#foff').textContent = t('Hors de la trace · {d}', { d: fmtDist(pr.d) });
    $('#gdist').textContent = left < 20 ? t('Arrivé') : fmtDist(left);
    $('#gdir').textContent = t('Km {a} sur {b}', { a: num(along / 1000, 1), b: num(R.total / 1000, 1) });
    $('#gpos').textContent = `${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}${s.acc ? ` · ± ${Math.round(s.acc)} m` : ''}`;
    const [x, y] = shape.proj(me), fme = $('#fme');
    if (fme) { fme.setAttribute('cx', x.toFixed(1)); fme.setAttribute('cy', y.toFixed(1)); }
    const now = Date.now();
    if (now - nav.at < 1000) return;
    nav.at = now;
    const [up, down] = profileUpDown(R.prof.filter(([c]) => c >= along), R.thr);
    if (R.prof.length) $('#gdir').textContent += ` · ${t('reste +{up} −{down} m', { up: Math.round(up), down: Math.round(down) })}`;
    const eta = left < 20 ? null : navEta(nav, left, up, down, false);
    $('#gstats').innerHTML = navCells([
      [t('Vitesse'), s.v != null ? `${Math.round(s.v * 3.6)} km/h` : '—'],
      [t('Arrivée'), eta ? fmtTime(new Date(now + eta)) : '—'],
      [t('Durée'), eta ? fmtDur(eta) : '—'],
      ['D+', `${Math.round(climb.gain()[0])} m`],
      ['D−', `${Math.round(climb.gain()[1])} m`],
      [t('Altitude'), s.alt != null ? `${Math.round(s.alt)} m` : '—'],
      [t('Montée'), fmtRate(climb.rate())],
      [t('Pente'), fmtSlope(climb.slope())],
      sunCell(now, s.lat, s.lon),
    ]);
  };
  if (window.Offline) Offline.start();
}

