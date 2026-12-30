// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// ----- Ciel : carte du ciel, sur l'image de l'appareil photo ou seule -----
// Orientation : matrice de rotation de Sensors.java (axes de l'écran → est, nord magnétique, haut), corrigée de la
// déclinaison (s.d). Un astre (hauteur, azimut) passe dans les axes de l'écran par la transposée, puis est projeté
// comme par l'objectif : focale tirée du champ de vision de l'appareil photo (Device.cameraFov), 66° à défaut.
// Hauteurs apparentes : réfraction près de l'horizon (Bennett), parallaxe de la lune (~1°).
// Étoiles et constellations : ciel.js (d3-celestial, catalogue Hipparcos), coordonnées J2000 ramenées à la date
// (précession, formule approchée). Planètes : éléments orbitaux approchés du JPL (1800-2050), à une minute d'arc près.
let arStream = null;
const refraction = h => h > -2 ? 1.02 / Math.tan(RAD * (h + 10.3 / (h + 5.11))) / 60 : 0;
const sunApp = (t, lat, lon) => { const [h, a] = sunPos(t, lat, lon); return [h + refraction(h), a]; };
const moonApp = (t, lat, lon) => { const [h, , a] = moonPos(t, lat, lon), ht = h - 0.95 * Math.cos(h * RAD); return [ht + refraction(ht), a]; };
// Ascension droite et déclinaison (degrés) → [hauteur apparente, azimut] au lieu et à l'instant donnés.
function eqToHor(ra, dec, t, lat, lon) {
  const d = toDays(t), phi = RAD * lat, H = RAD * (280.16 + 360.9856235 * d + lon - ra), de = RAD * dec;
  const h = Math.asin(Math.sin(phi) * Math.sin(de) + Math.cos(phi) * Math.cos(de) * Math.cos(H)) / RAD;
  return [h + refraction(h), azimuth(H, de, phi)];
}
// Précession depuis J2000 (formules du premier ordre).
function precess(ra, dec, t) {
  const y = toDays(t) / 365.25, a = RAD * ra, dd = RAD * dec;
  return [ra + y * (46.1 + 20.04 * Math.sin(a) * Math.tan(dd)) / 3600, dec + y * 20.04 * Math.cos(a) / 3600];
}
// Rang dans CIEL.zones de la constellation d'un point (coordonnées de la date t). Les limites de l'UAI sont fixées à
// l'équinoxe 1875 : rotation complète jusqu'à lui, exacte aussi près des pôles. CIEL.limites va du nord au sud : le premier
// bord sud sous le point donne sa constellation ; aucun : l'Octant, autour du pôle sud.
function constellationDe(C, ra, dec, t) {
  const y = -125 - toDays(t) / 365.25, z = RAD * y * 23.05 / 3600, th = RAD * y * 20.04 / 3600, a = RAD * ra + z, d = RAD * dec;
  const c = Math.cos(d) * Math.cos(a), s = Math.sin(d);
  const h = ((Math.atan2(Math.cos(d) * Math.sin(a), Math.cos(th) * c - Math.sin(th) * s) + z) / RAD * 240 + 172800) % 86400;
  const de = Math.asin(Math.max(-1, Math.min(1, Math.sin(th) * c + Math.cos(th) * s))) / RAD * 60, l = C.limites;
  for (let i = 0; i < l.length; i += 4) if (de >= l[i + 2] && h >= l[i] && h < l[i + 1]) return l[i + 3];
  return C.zones.findIndex(([n]) => C.cons[n[0]][0] === 'Octant');
}
// Planètes visibles à l'œil nu : a, e, I, L, ϖ, Ω à J2000, puis leur variation par siècle.
const PLANETES = [
  [t('Mercure'), '#d8cbb6', [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  [t('Vénus'), '#fff6d8', [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255], [0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418]],
  [t('Mars'), '#ff8a5c', [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  [t('Jupiter'), '#ffe2b0', [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  [t('Saturne'), '#f3d98e', [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
];
const TERRE = [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]];
// Position héliocentrique écliptique (unités astronomiques).
function orbite([e0, de], T) {
  const [a, e, I, L, w, O] = e0.map((v, i) => v + de[i] * T);
  let M = ((L - w) % 360 + 540) % 360 - 180, E = M + e / RAD * Math.sin(M * RAD);
  for (let k = 0; k < 6; k++) E -= (E - e / RAD * Math.sin(E * RAD) - M) / (1 - e * Math.cos(E * RAD));
  const x = a * (Math.cos(E * RAD) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E * RAD);
  const om = RAD * (w - O), Om = RAD * O, i = RAD * I;
  const co = Math.cos(om), so = Math.sin(om), cO = Math.cos(Om), sO = Math.sin(Om), ci = Math.cos(i), si = Math.sin(i);
  return [(co * cO - so * sO * ci) * x + (-so * cO - co * sO * ci) * y, (co * sO + so * cO * ci) * x + (-so * sO + co * cO * ci) * y, so * si * x + co * si * y];
}
// [ascension droite, déclinaison] géocentriques d'une planète, en degrés.
function planetEq(p, t) {
  const T = toDays(t) / 36525, P = orbite([p[2], p[3]], T), E = orbite(TERRE, T);
  const x = P[0] - E[0], y = P[1] - E[1], z = P[2] - E[2];
  const ye = y * Math.cos(OBL) - z * Math.sin(OBL), ze = y * Math.sin(OBL) + z * Math.cos(OBL);
  return [(Math.atan2(ye, x) / RAD + 360) % 360, Math.atan2(ze, Math.hypot(x, ye)) / RAD];
}
// Couleur d'une étoile d'après son indice B−V : bleutée, blanche, jaune, orangée.
function starColor(bv) {
  const k = Math.max(0, Math.min(1, (bv + 0.3) / 1.9));
  const c = [[170, 191, 255], [255, 255, 255], [255, 236, 200], [255, 190, 130]], f = k * 3, i = Math.min(2, Math.floor(f)), u = f - i;
  return `rgb(${c[i].map((v, j) => Math.round(v + (c[i + 1][j] - v) * u)).join(',')})`;
}
function arCamera(on) {
  if (!on || !$('#ciel') || !store.get('cielCam', true)) { if (arStream) arStream.getTracks().forEach(x => x.stop()); arStream = null; const v = $('#ciel video'); if (v) v.srcObject = null; return; }
  if (arStream || !navigator.mediaDevices) return;
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
    .then(st => {
      const v = $('#ciel video');
      if (!v || document.hidden || !store.get('cielCam', true)) return st.getTracks().forEach(x => x.stop());
      arStream = st; v.srcObject = st; v.play().catch(() => {});
    }).catch(() => {});
}
document.addEventListener('visibilitychange', () => arCamera(!document.hidden));
// Ce que montre le Ciel : chaque couche s'affiche ou se masque, choix gardé.
// Étoiles et constellations gardent leur nom français dans ciel.js : traduites à l'affichage.
const nomCiel = n => LANGUE === 'en' && TEXTES_EN[`${n.replace(/\u2005/g, ' ')}§ciel`] || n;
const CIEL_COUCHES = [['etoiles', t('Étoiles')], ['noms', t('Noms des étoiles')], ['const', t('Constellations')], ['zodiaque', t('Zodiaque')], ['planetes', t('Planètes')],
  ['soleil', t('Soleil')], ['lune', t('Lune')], ['grille', t('Repères')]];
const cielCouches = () => ({ ...Object.fromEntries(CIEL_COUCHES.map(([k]) => [k, true])), ...store.get('cielCouches', {}) });
function renderSky() {
  renderPage(t('Ciel'), `<div id="ciel"><video muted playsinline></video><canvas></canvas>
    <div class="ar-hud" id="ar-hud"></div><div class="ar-info" id="ar-info" hidden></div>
    <div class="ar-warn" id="ar-warn" hidden>${t('Boussole à calibrer')}</div>
    <button class="sky-btn" id="ar-cam" aria-label="${t('Appareil photo')}">${icon('camera')}</button>
    <button class="sky-btn" id="ar-lay" aria-label="${t('Affichage')}" aria-expanded="false">${icon('layers')}</button>
    <div class="ar-lays" id="ar-lays" role="group" aria-label="${t('Affichage')}" hidden>${CIEL_COUCHES.map(([k, l]) => `<button data-cc="${k}" aria-pressed="false">${l}</button>`).join('')}</div>
    <div class="ar-time"><div class="ar-track"><div class="ar-ev" id="ar-ev"></div><input type="range" id="ar-t" min="0" max="1439" step="1" aria-label="${t('Heure')}"></div>
    <button class="ar-now" id="ar-now" hidden>${t('Maintenant')}</button><b id="ar-tl"></b></div></div>`);
  document.body.className = 'skyfull';
  const box = $('#ciel'), cv = $('#ciel canvas'), ctx = cv.getContext('2d'), vid = $('#ciel video'), slider = $('#ar-t');
  const fov = (window.Device && Device.cameraFov && Device.cameraFov()) || 66;
  if (window.Device) Device.keepAwake(true);
  const camBtn = () => $('#ar-cam').classList.toggle('on', store.get('cielCam', true));
  $('#ar-cam').onclick = () => { store.set('cielCam', !store.get('cielCam', true)); camBtn(); arCamera(true); paint(); };
  camBtn(); arCamera(true);
  let L = cielCouches();
  const layBtns = () => document.querySelectorAll('#ar-lays [data-cc]').forEach(b => { b.classList.toggle('on', !!L[b.dataset.cc]); b.setAttribute('aria-pressed', !!L[b.dataset.cc]); });
  $('#ar-lay').onclick = () => { const o = $('#ar-lays').hidden; $('#ar-lays').hidden = !o; $('#ar-lay').classList.toggle('on', o); $('#ar-lay').setAttribute('aria-expanded', o); };
  document.querySelectorAll('#ar-lays [data-cc]').forEach(b => b.onclick = () => { L = { ...L, [b.dataset.cc]: !L[b.dataset.cc] }; store.set('cielCouches', L); layBtns(); paint(); });
  layBtns();
  const C = window.CIEL || { stars: [], noms: {}, lines: [], cons: [], zones: [], limites: [] };
  // Constellations : nom, symbole du zodiaque (forme texte, pas émoji), rangs de ses noms et de ses tracés.
  const ZONES = C.zones.map(([ci, sym, li]) => ({ ci, nom: nomCiel(C.cons[ci[0]][0]), sym: sym && sym + '\uFE0E', li }));
  const CARD = [0, 2, 4, 6, 8, 10, 12, 14].map(i => DIRS[i]);
  const ring = h => Array.from({ length: 73 }, (_, i) => [h, i * 5]);
  const grid = [ring(30), ring(60), ...Array.from({ length: 8 }, (_, k) => Array.from({ length: 18 }, (_, i) => [i * 5, k * 45]))];
  // Visée par défaut (plein sud, 30° de haut) jusqu'aux premières mesures des capteurs.
  const vise = (az, h) => {
    const A = RAD * az, e = RAD * h, X = [Math.cos(A), -Math.sin(A), 0], Z = [-Math.sin(A) * Math.cos(e), -Math.cos(A) * Math.cos(e), -Math.sin(e)];
    const Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
    return [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]];
  };
  let pos = null, decl = 0, cal = true, target = vise(180, 30), cur = target.slice(), live = true, chosen = null, sky = null, raf = 0, sous = null;
  // Vecteur unitaire (est, nord, haut) dans le repère magnétique des capteurs.
  const vec = ([h, az]) => { const a = RAD * (az - decl), c = Math.cos(h * RAD); return [c * Math.sin(a), c * Math.cos(a), Math.sin(h * RAD)]; };
  // Positions de l'instant choisi : recalculées toutes les 30 s, au changement d'heure ou de lieu.
  const compute = () => {
    if (!pos) return;
    const at = live ? new Date() : chosen, t0 = new Date(at); t0.setHours(0, 0, 0, 0);
    const instant = k => new Date(t0.getTime() + k * 6e5), { lat, lon } = pos;
    const noon = new Date(t0); noon.setHours(12);
    const st = sunTimes(noon, lat, lon), mt = moonTimes(t0, lat, lon), ph = moonPhase(at);
    const hor = (ra, dec) => { const [r, d] = precess(ra, dec, at); return eqToHor(r, d, at, lat, lon); };
    const stars = [];
    for (let i = 0; i < C.stars.length; i += 4) {
      const p = hor(C.stars[i], C.stars[i + 1]);
      stars.push({ p, mag: C.stars[i + 2], col: starColor(C.stars[i + 3]), nom: C.noms[i / 4] });
    }
    sky = {
      t: at, ph, stars,
      lines: C.lines.map(l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push(hor(l[i], l[i + 1])); return o; }),
      cons: C.cons.map(([n, ra, dec]) => [nomCiel(n), hor(ra, dec)]),
      planets: PLANETES.map(p => { const [ra, dec] = planetEq(p, at); return [p[0], p[1], eqToHor(ra, dec, at, lat, lon)]; }),
      sunPath: Array.from({ length: 145 }, (_, k) => sunApp(instant(k), lat, lon)),
      moonPath: Array.from({ length: 145 }, (_, k) => moonApp(instant(k), lat, lon)),
      sun: sunApp(at, lat, lon), moon: moonApp(at, lat, lon),
    };
    if (live) slider.value = at.getHours() * 60 + at.getMinutes();
    $('#ar-tl').textContent = fmtTime(at);
    $('#ar-now').hidden = live;
    const mark = (d, html, cls) => d ? `<span class="${cls}" style="left:${(d - t0) / DAY * 100}%">${html}</span>` : '';
    const sun = Array.isArray(st.sun) ? st.sun : [];
    $('#ar-ev').innerHTML = mark(sun[0], icon('sunrise'), 'ev-sun') + mark(sun[1], icon('sunset'), 'ev-sun')
      + mark(mt.rise, '', 'ev-moon') + mark(mt.set, '', 'ev-moon');
    paint();
  };
  slider.oninput = () => {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    chosen = new Date(t0.getTime() + slider.value * 6e4); live = false; compute();
  };
  $('#ar-now').onclick = () => { live = true; compute(); };
  const tick = setInterval(() => { if (!$('#ciel')) return clearInterval(tick); if (live) compute(); }, 30000);
  const paint = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const draw = () => {
    raf = 0;
    if (!$('#ciel')) return;
    // Lissage selon l'écart : le bruit des capteurs (petits écarts, téléphone immobile) est moyenné, un vrai
    // mouvement est suivi vite.
    const ecart = target.reduce((m, v, i) => Math.max(m, Math.abs(v - cur[i])), 0);
    const k = Math.min(0.35, Math.max(0.03, (ecart - 0.004) * 6));
    for (let i = 0; i < 9; i++) cur[i] += (target[i] - cur[i]) * k;
    const m = cur, W = box.clientWidth, H = box.clientHeight, dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // Image de l'appareil photo seulement une fois le flux reçu ; sinon (refus, pas d'appareil) le ciel de nuit.
    const cam = !!(store.get('cielCam', true) && arStream);
    box.classList.toggle('cam', cam);
    const vw = vid.videoWidth, vh = vid.videoHeight;
    const long = cam && vw && vh ? Math.max(vw, vh) * Math.max(W / vw, H / vh) : Math.max(W, H);
    // Champ de l'objectif avec l'image de l'appareil photo (le ciel doit s'y superposer) ; sans elle, plus large.
    const f = long / 2 / Math.tan((cam ? fov : Math.max(fov, 90)) / 2 * RAD);
    // [x, y, profondeur] : profondeur = cosinus de l'écart à l'axe de l'objectif, négative derrière soi.
    const projV = ([e, n, u]) => {
      const x = m[0] * e + m[3] * n + m[6] * u, y = m[1] * e + m[4] * n + m[7] * u, z = -(m[2] * e + m[5] * n + m[8] * u);
      return [W / 2 + f * x / Math.max(z, 1e-3), H / 2 - f * y / Math.max(z, 1e-3), z, x, y];
    };
    const proj = p => projV(vec(p));
    const inView = (x, y, z, pad = 30) => z > 0.2 && x > -pad && x < W + pad && y > -pad && y < H + pad;
    const path = (pts, keep = () => true) => {
      ctx.beginPath();
      let on = false;
      for (const p of pts) {
        const [x, y, z] = proj(p);
        if (z > 0.2 && keep(p)) { on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; } else on = false;
      }
    };
    const label = (txt, x, y, font, color, align = 'left') => {
      ctx.font = font; ctx.textAlign = align; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(txt, x, y);
      ctx.fillStyle = color; ctx.fillText(txt, x, y);
    };
    // Sol, sans l'appareil photo : sous l'horizon, du côté du nadir.
    if (!cam) {
      const nad = [-m[6], m[7]], nl = Math.hypot(...nad) || 1, far = 4 * Math.max(W, H);
      const hz = ring(0).map(proj).filter(q => q[2] > 0.05);
      ctx.fillStyle = 'rgba(22,30,24,.92)';
      if (hz.length > 1) {
        ctx.beginPath(); hz.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        for (let i = hz.length - 1; i >= 0; i--) ctx.lineTo(hz[i][0] + nad[0] / nl * far, hz[i][1] + nad[1] / nl * far);
        ctx.closePath(); ctx.fill();
      } else if (-m[8] < 0) ctx.fillRect(0, 0, W, H);
    }
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.22)';
    if (L.grille) grid.forEach(g => { path(g); ctx.stroke(); });
    if (sky) {
      // Constellations : tracés, puis noms.
      ctx.strokeStyle = 'rgba(140,170,230,.45)'; ctx.lineWidth = 1;
      // Sous l'horizon : rien (le sol cache le ciel).
      const up = p => p[0] > -0.5;
      if (L.const) sky.lines.forEach(l => { path(l, up); ctx.stroke(); });
      // Constellation visée : le centre de la vue, ramené en ascension droite et déclinaison.
      sous = null;
      if ((L.const || L.zodiaque) && ZONES.length) {
        const dE = -m[2], dN = -m[5], dU = Math.max(-1, Math.min(1, -m[8])), A = Math.atan2(dE, dN) + decl * RAD, h = Math.asin(dU), phi = pos.lat * RAD;
        const dec = Math.asin(Math.sin(phi) * Math.sin(h) + Math.cos(phi) * Math.cos(h) * Math.cos(A)) / RAD;
        const H = Math.atan2(-Math.sin(A) * Math.cos(h), Math.cos(phi) * Math.sin(h) - Math.sin(phi) * Math.cos(h) * Math.cos(A)) / RAD;
        const ra = ((280.16 + 360.9856235 * toDays(sky.t) + pos.lon - H) % 360 + 360) % 360;
        const z = h > -0.5 * RAD ? ZONES[constellationDe(C, ra, dec, sky.t)] : null;
        // Couche Constellations masquée : seuls les signes du zodiaque s'allument.
        if (z && (L.const || z.sym)) {
          sous = z;
          ctx.save();
          ctx.strokeStyle = '#ffd66e'; ctx.lineWidth = 2.5; ctx.shadowColor = 'rgba(255,200,80,.8)'; ctx.shadowBlur = 8;
          sous.li.forEach(k => { path(sky.lines[k], up); ctx.stroke(); });
          ctx.restore();
        }
      }
      const zNom = new Map(L.zodiaque ? ZONES.filter(z => z.sym).map(z => [z.ci[0], z.sym]) : []);
      sky.cons.forEach(([n, p], ci) => {
        const sym = zNom.get(ci), hi = sous && sous.ci.includes(ci), nom = sym ? `${sym} ${n}` : n;
        if (!(L.const || hi)) return;
        const [x, y, z2] = proj(p);
        if (!up(p) || !inView(x, y, z2, 0)) return;
        if (hi) label(nom, x, y, '600 16px sans-serif', '#ffd66e', 'center');
        else label(nom, x, y, '12px sans-serif', 'rgba(170,195,240,.8)', 'center');
      });
      // Étoiles : taille et éclat selon la magnitude.
      for (const s of L.etoiles ? sky.stars : []) {
        if (!up(s.p)) continue;
        const [x, y, z] = proj(s.p);
        if (!inView(x, y, z, 4)) continue;
        const r = Math.max(0.6, (5.8 - s.mag) * 0.75);
        ctx.globalAlpha = Math.min(1, 0.35 + (5.5 - s.mag) / 4);
        ctx.fillStyle = s.col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
        if (s.nom && L.noms) label(nomCiel(s.nom), x + r + 4, y + 4, '12px sans-serif', s.nom === 'Étoile Polaire' ? '#ffe9a0' : 'rgba(255,255,255,.85)');
      }
      ctx.lineCap = 'round';
      ctx.setLineDash([2, 6]); ctx.strokeStyle = 'rgba(201,211,230,.6)'; ctx.lineWidth = 2;
      if (L.lune) { path(sky.moonPath, p => p[0] > -1); ctx.stroke(); }
      ctx.setLineDash([]); ctx.strokeStyle = 'rgba(255,200,60,.55)'; ctx.lineWidth = 4;
      if (L.soleil) { path(sky.sunPath, p => p[0] > -1); ctx.stroke(); }
      ctx.lineCap = 'butt';
      if (L.soleil) sky.sunPath.forEach((p, k) => {
        if (k % 6 || p[0] < 0) return;
        const [x, y, z] = proj(p);
        if (!inView(x, y, z)) return;
        ctx.fillStyle = '#ffc83c'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
        label(t('{h} h', { h: k / 6 }), x + 7, y - 6, '13px sans-serif', '#fff');
      });
      if (L.planetes) sky.planets.forEach(([n, col, p]) => {
        const [x, y, z] = proj(p);
        if (!up(p) || !inView(x, y, z)) return;
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill();
        label(n, x + 8, y + 4, '600 12px sans-serif', col);
      });
    }
    // Horizon et points cardinaux.
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5;
    path(ring(0)); ctx.stroke();
    CARD.forEach((c, i) => { const [x, y, z] = proj([0, i * 45]); if (z > 0.2) label(c, x, y + 20, '600 16px sans-serif', '#fff', 'center'); });
    let info = '';
    if (sky) {
      // Astre visible : dessiné ; hors du cadre : pastille au bord, dans sa direction.
      const rouge = document.documentElement.dataset.theme === 'night';
      const body = (p, drawIt, col, etoile = false) => {
        const [x, y, z, dx, dy] = proj(p);
        if (inView(x, y, z, 20)) { drawIt(x, y); return z; }
        const ang = Math.atan2(-dy, dx), c = Math.cos(ang), s = Math.sin(ang);
        // Marges : la direction visée en haut, le curseur de l'heure en bas.
        const k = Math.min((W / 2 - 24) / Math.abs(c || 1e-6), (H / 2 - (s > 0 ? 120 : 80)) / Math.abs(s || 1e-6));
        const ex = W / 2 + c * k, ey = H / 2 + s * k;
        ctx.fillStyle = col; ctx.beginPath();
        // Étoile : pastille à quatre branches ; Soleil et Lune : ronde.
        if (etoile) for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 : 12, a = i * Math.PI / 4 - Math.PI / 2; ctx.lineTo(ex + r * Math.cos(a), ey + r * Math.sin(a)); }
        else ctx.arc(ex, ey, 9, 0, 7);
        // Nuit rouge : sans couleurs, la Lune se distingue du Soleil par une pastille creuse.
        if (rouge && col === '#dfe6f3') { ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke(); } else ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(ex + c * 12 - s * 6, ey + s * 12 + c * 6); ctx.lineTo(ex + c * 20, ey + s * 20); ctx.lineTo(ex + c * 12 + s * 6, ey + s * 12 - c * 6); ctx.stroke();
        return z;
      };
      const zm = !L.lune ? -1 : body(sky.moon, (x, y) => {
        const age = sky.ph.age, k = Math.cos(2 * Math.PI * age), R = 14, up = -Math.PI / 2;
        ctx.fillStyle = 'rgba(20,26,40,.85)'; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
        ctx.fillStyle = '#f1f4fa'; ctx.beginPath();
        ctx.arc(x, y, R, up, up + Math.PI, age >= 0.5);
        ctx.ellipse(x, y, Math.abs(k) * R, R, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === (age < 0.5));
        ctx.fill();
      }, '#dfe6f3');
      const zs = !L.soleil ? -1 : body(sky.sun, (x, y) => {
        ctx.fillStyle = '#ffc83c'; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill(); ctx.stroke();
        // Nuit rouge : des rayons, pour ne pas le confondre avec la pleine lune.
        if (rouge) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.moveTo(x + 17 * Math.cos(a), y + 17 * Math.sin(a)); ctx.lineTo(x + 22 * Math.cos(a), y + 22 * Math.sin(a)); } ctx.stroke(); }
      }, '#ffc83c');
      // Étoile Polaire, au-dessus de l'horizon : déjà dessinée dans le cadre, pastille au bord sinon.
      const polaire = L.etoiles && sky.stars.find(s => s.nom === 'Étoile Polaire');
      if (polaire && polaire.p[0] > 0) body(polaire.p, () => {}, '#ffe9a0', true);
      // Astre visé (moins de 5° du centre) : son nom, son heure, sa hauteur.
      const near = Math.cos(5 * RAD), hm = fmtTime(sky.t), haut = h => t('{n}° de haut', { n: Math.round(h) });
      const vu = (p, lim = near) => projV(vec(p))[2] > lim;
      const pl = L.planetes && sky.planets.find(([, , p]) => vu(p, Math.cos(3 * RAD)));
      const et = L.etoiles && sky.stars.find(s => s.nom && vu(s.p, Math.cos(3 * RAD)));
      if (zs > near) info = `<b>${t('Soleil')}</b><span>${hm} · ${haut(sky.sun[0])}</span>`;
      else if (zm > near) info = `<b>${t('Lune')}</b><span>${hm} · ${sky.ph.name} (${t('{n} %', { n: Math.round(sky.ph.lit * 100) })})</span><span>${haut(sky.moon[0])}</span>`;
      else if (pl) info = `<b>${pl[0]}</b><span>${hm} · ${haut(pl[2][0])}</span>`;
      else if (et) info = `<b>${nomCiel(et.nom)}</b><span>${haut(et.p[0])}${et.nom === 'Étoile Polaire' ? ` · ${t('direction du nord')}` : ''}</span>`;
      else if (sous) info = L.zodiaque && sous.sym ? `<b>${sous.sym} ${sous.nom}</b><span>${t('Signe du zodiaque')}</span>` : `<b>${sous.nom}</b><span>${t('Constellation')}</span>`;
    }
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(W / 2, H / 2, 22, 0, 7); ctx.stroke();
    $('#ar-info').hidden = !info;
    $('#ar-info').innerHTML = info;
    // Direction visée : dos du téléphone.
    const az = (Math.atan2(-m[2], -m[5]) / RAD + decl + 360) % 360, alt = Math.asin(Math.max(-1, Math.min(1, -m[8]))) / RAD;
    $('#ar-hud').innerHTML = `<b>${Math.round(az) % 360}° ${DIRS[Math.round(az / 22.5) % 16]}</b><span>${Math.round(alt)}°</span>`;
    $('#ar-warn').hidden = cal;
    if (target.some((v, i) => Math.abs(v - cur[i]) > 1e-3)) paint();
  };
  const resize = () => { if (!$('#ciel')) return window.removeEventListener('resize', resize); paint(); };
  window.addEventListener('resize', resize);
  onFixSet(s => {
    if (s.lat != null && (!pos || Math.abs(s.lat - pos.lat) + Math.abs(s.lon - pos.lon) > 0.01)) { pos = { lat: s.lat, lon: s.lon }; compute(); }
    if (s.d != null && s.d !== decl) { decl = s.d; paint(); }
    cal = !s.cal;
    if (!s.m) return;
    target = s.m;
    paint();
  });
  // Dernière position connue, pour dessiner le ciel avant le premier point GPS.
  const der = window.Offline && Offline.derniere ? String(Offline.derniere()).split(',').map(Number) : [];
  if (der.length === 2 && der.every(isFinite)) { pos = { lat: der[0], lon: der[1] }; compute(); }
  paint();
  if (window.Offline) Offline.start();
}
window.renderSky = renderSky; // page ouverte par app.js (TOOLS)
window.arCamera = arCamera; // coupée par stopTools (app-instruments.js)
