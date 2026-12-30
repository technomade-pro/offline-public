// ----- Pages Guidage et Suivre la trace -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Distances, caps et lecture des traces restent dans app-navigation.js ; les alertes du suivi viennent de FollowService.java.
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
  onFixSet(s => {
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
  });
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
  onFixSet(s => {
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
  });
  if (window.Offline) Offline.start();
}
window.renderGoto = renderGoto; // pages ouvertes par app.js (TOOLS)
window.renderFollow = renderFollow;
