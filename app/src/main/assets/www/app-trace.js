// ----- Page Trace : enregistrement et fiche d'une trace -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Lecture et calculs des traces restent dans app-navigation.js ; l'enregistrement est fait par Android (TrackService.java).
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
window.renderTrace = renderTrace; // page ouverte par app.js (TOOLS)
