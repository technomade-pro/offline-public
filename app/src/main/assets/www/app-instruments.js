// ---------- Boussole ----------
// Les mesures viennent de Sensors.java, qui appelle window.onSensors.
const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'].map(d => LANGUE === 'en' ? d.replace(/O/g, 'W') : d);
const deg = v => (Math.round(v) % 360 + 360) % 360;
const num = (v, n) => v.toFixed(n).replace('.', DECIMALE);

function roseSvg(extra = '', over = '') {
  let g = '';
  for (let a = 0; a < 360; a += 5) {
    const r = a % 30 === 0 ? 76 : a % 10 === 0 ? 81 : 84;
    g += `<line class="${a % 30 ? 'tk' : 'tk l'}" y1="-88" y2="-${r}" transform="rotate(${a})"/>`;
  }
  g += [['N', 0], ['E', 90], ['S', 180], [t('O'), 270]]
    .map(([l, a]) => `<text class="cd${l === 'N' ? ' n' : ''}" transform="rotate(${a}) translate(0 -61)">${l}</text>`).join('');
  g += [30, 60, 120, 150, 210, 240, 300, 330]
    .map(a => `<text class="nm" transform="rotate(${a}) translate(0 -65)">${a}</text>`).join('');
  // extra : dessin qui tourne avec la rose (repère de destination) ; over : dessin fixe par-dessus (flèche d'Aller vers).
  return `<svg class="rose" viewBox="-100 -100 200 200" aria-hidden="true">
    <circle class="ring" r="92"/><g id="rose">${g}${extra}</g>
    <path class="lubber" d="M0 -99 L-7 -86 L7 -86 Z"/>${over || '<circle class="hub" r="3"/><line class="axis" y1="-40" y2="40"/>'}</svg>`;
}

function dms(v, pos, neg) {
  const t = Math.round(Math.abs(v) * 36000); // dixièmes de seconde
  const d = Math.floor(t / 36000), m = Math.floor(t % 36000 / 600), s = t % 600 / 10;
  return `${d}°${String(m).padStart(2, '0')}′${num(s, 1).padStart(4, '0')}″ ${v >= 0 ? pos : neg}`;
}

// Cadran de la Boussole (2.59) : il tourne avec le nord, lettres et aiguille comprises ; le repère du haut est fixe.
function compassSvg() {
  const g = Array.from({ length: 36 }, (_, i) => `<line class="${i % 3 ? 'tk' : 'tk l'}" y1="-115" y2="${i % 3 ? -105 : -100}" transform="rotate(${i * 10})"/>`).join('')
    + [['N', 0], ['E', 90], ['S', 180], [t('O'), 270]].map(([l, a]) => `<text class="cd${a ? '' : ' n'}" transform="rotate(${a}) translate(0 -80)">${l}</text>`).join('');
  return `<svg class="cadran" viewBox="-122 -125 244 247" aria-hidden="true"><circle class="fond" r="120"/>
    <g id="rose">${g}<path class="nord" d="M0 -62L10 0H-10Z"/><path class="sud" d="M0 62L10 0H-10Z"/></g>
    <path class="repere" d="M0 -106L-9 -124H9Z"/><circle class="axe" r="9"/></svg>`;
}
// Précision du cap, en degrés ; au-delà de 25°, seuil de « Calibrer » dans Sensors.java.
const CAP_QUAL = [[10, t('bonne')], [25, t('moyenne')], [Infinity, t('faible')]];
function renderCompass() {
  renderPage(t(COMPASS), `<div class="compass">${compassSvg()}<div class="cp-info">
    <p class="hdg" id="hsay" role="button" tabindex="0" aria-label="${t('Cap actuel : toucher pour l’entendre')}"><b id="hdg">—</b> <span id="hdir"></span></p>
    <p class="hsub" id="hsub"></p>
    <p class="cal" id="cal" hidden>${t('Calibrer : tracer un 8 avec le téléphone')}</p>
    <div class="ustats">${uiStat(t('Déclinaison'), '—', { ic: 'compass', id: 'decl' })}${uiStat(t('Précision'), '—', { ic: 'gauge', id: 'cape' })}</div>
    <a class="btn solid wide" href="#/points">${icon('route')}${t('Aller vers un lieu')}</a>
    <h2 class="wx-h">${t('Position')}</h2>
    <div class="plist">
      <div class="prow">${pic('pin')}<span><span id="dec">—</span><small id="dms"></small></span><button id="copy" class="p-act" disabled>${t('Copier')}</button></div>
      <div class="prow">${pic('speed')}<span>${t('Précision GPS')}<small id="accn"></small></span><b class="rv" id="acc">—</b></div>
      <div class="prow">${pic('alt')}<span>${t('Altitude')}</span><b class="rv" id="alt">—</b></div>
      <div class="prow">${pic('satellite')}<span>${t('Satellites')}<small>${t('utilisés / captés')}<span id="sats"></span></small></span><b class="rv" id="satn">—</b></div>
      ${listRow({ title: t('Voir sur la carte'), href: '#/map', ic: 'map' })}
    </div></div></div>`);
  rot = null;
  // TalkBack : le cap change sans cesse, il n'est annoncé que sur demande.
  const say = () => announce(`${t('Cap')} ${$('#hdg').textContent} ${$('#hdir').textContent}`.trim());
  $('#hsay').onclick = say;
  $('#hsay').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); say(); } };
  $('#copy').onclick = () => {
    const text = `${$('#dec').textContent} (${$('#dms').textContent.replace(/\u00a0/g, ' ')})`;
    if (window.Offline) Offline.copy(text); else navigator.clipboard?.writeText(text);
    $('#copy').textContent = t('Copié');
    announce(t('Position copiée'));
    setTimeout(() => { if ($('#copy')) $('#copy').textContent = t('Copier'); }, 1500);
  };
  if (window.Offline) Offline.start();
}

let rot = null;
let onFix = null; // outil qui attend la position (soleil, ébullition)
window.onSensors = s => {
  hudSensors(s);
  refreshOnFix(s);
  if (onFix) onFix(s);
  if (!$('#hdg')) return;
  if (s.h != null) {
    const known = s.d != null;
    const h = known ? s.h + s.d : s.h;
    rot = turnTo(rot, -h, 1);
    $('#rose').setAttribute('transform', `rotate(${rot})`);
    $('#hdg').textContent = deg(h) + '°';
    $('#hdir').textContent = DIRS[Math.round(deg(h) / 22.5) % 16];
    $('#hsub').textContent = known ? t('nord géographique') : t('nord magnétique');
    $('#decl').textContent = known ? `${s.d >= 0 ? '+' : '−'}${num(Math.abs(s.d), 1)}°` : '—';
    $('#decln').textContent = known ? t('cap magnétique {n}°', { n: deg(s.h) }) : '';
  }
  // Précision du cap : seulement si Android l'estime (Sensors.java), jamais déduite du calibrage.
  const he = s.h != null && Number.isFinite(s.he) && s.he > 0 ? Math.max(1, Math.round(s.he)) : 0;
  $('#cape').textContent = he ? `± ${he}°` : '—';
  $('#capen').textContent = he ? CAP_QUAL.find(([m]) => he <= m)[1] : '';
  $('#cal').hidden = !s.cal;
  const sl = satList(s), sd = satSummary(s);
  $('#satn').textContent = sl.length ? `${sl.reduce((n, x) => n + x.used, 0)} / ${sl.reduce((n, x) => n + x.seen, 0)}` : '—';
  $('#sats').textContent = sd === '—' ? '' : ` · ${sd}`;
  const has = s.lat != null;
  $('#copy').disabled = !has;
  if (!has) {
    $('#dec').textContent = s.perm ? t('Recherche GPS…') : t('Position non autorisée');
    return;
  }
  const lat = s.lat.toFixed(5), lon = s.lon.toFixed(5);
  $('#dec').textContent = `${lat}, ${lon}`;
  $('#dms').textContent = `${dms(s.lat, 'N', 'S').replace(' ', '\u00a0')} ${dms(s.lon, 'E', t('O')).replace(' ', '\u00a0')}`;
  $('#alt').textContent = s.alt != null ? `${Math.round(s.alt)} m` : '—';
  const age = Math.round((Date.now() - s.t) / 60000);
  $('#acc').textContent = s.acc != null ? `± ${Math.round(s.acc)} m` : '—';
  $('#accn').textContent = age >= 2 ? t('il y a {duree}', { duree: t('{n} min', { n: age }) }) : '';
};

// Satellites par constellation, venant de Sensors.java : { nom: [captés, utilisés, somme des signaux] }.
const satList = s => Object.entries(s.sat || {}).map(([n, [seen, used, cn0]]) => ({ n, seen, used, sig: seen ? cn0 / seen : 0 }))
  .sort((a, b) => b.used - a.used || b.seen - a.seen);
function satSummary(s) {
  const l = satList(s);
  if (s.prov === 'network' && !l.some(x => x.used)) return t('Position par le réseau mobile, sans satellite');
  return l.length ? l.map(x => `${x.n} ${x.used}/${x.seen}`).join(' · ') : '—';
}

// ---------- Outils ----------
const fmtTime = d => d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
const fmtDur = ms => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };

// Rythmes de signalisation, en millisecondes : [allumé, éteint, allumé, éteint, …], joués en boucle.
// SOS : trois courts, trois longs, trois courts (morse). Montagne : six signaux par minute, puis une minute
// de pause (voir le chapitre Signalisation).
function morseSOS(unit) {
  const dot = [unit, unit], dash = [unit * 3, unit];
  const seq = [...dot, ...dot, ...dot, ...dash, ...dash, ...dash, ...dot, ...dot, ...dot];
  seq[seq.length - 1] = unit * 7;
  return seq;
}
const MOUNTAIN = blast => { const s = []; for (let i = 0; i < 6; i++) s.push(blast, 10000 - blast); s[s.length - 1] += 60000; return s; };

let signalTimer = null, signalStep = null;
function playPattern(seq, set) {
  stopPattern();
  let i = 0;
  signalStep = set;
  const step = () => {
    set(i % 2 === 0);
    signalTimer = setTimeout(step, seq[i % seq.length]);
    i = (i + 1) % seq.length;
  };
  step();
}
function stopPattern() {
  clearTimeout(signalTimer);
  signalTimer = null;
  if (signalStep) signalStep(false);
  signalStep = null;
}

// Son de sifflet : deux fréquences proches et un léger trémolo, au volume maximum.
let audio = null, whistle = null;
function whistleOn(on) {
  if (on && !whistle) {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const g = audio.createGain();
    g.gain.value = 0.9;
    const trem = audio.createOscillator(), tg = audio.createGain();
    trem.frequency.value = 28; tg.gain.value = 0.25;
    trem.connect(tg).connect(g.gain);
    const oscs = [3150, 3350].map(f => { const o = audio.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); return o; });
    g.connect(audio.destination);
    [trem, ...oscs].forEach(o => o.start());
    whistle = { stop: () => { [trem, ...oscs].forEach(o => o.stop()); g.disconnect(); } };
  } else if (!on && whistle) {
    whistle.stop();
    whistle = null;
  }
}
function beep(n = 3) {
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  for (let i = 0; i < n; i++) {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 1000; g.gain.value = 0.8;
    o.connect(g).connect(audio.destination);
    const t = audio.currentTime + i * 0.5;
    o.start(t); o.stop(t + 0.3);
  }
}

let boilTimer = null;
function stopTools() {
  carteStop();
  stopPattern();
  whistleOn(false);
  toneOn(false);
  clearInterval(boilTimer);
  boilTimer = null;
  clearInterval(cellTimer);
  clearInterval(traceTimer);
  cellTimer = null;
  if (window.Steps) Steps.stop();
  if (window.Mesures) { Mesures.sound(false); Mesures.light(false); }
  if (window.Dictee) Dictee.stop();
  window.onSound = window.onLux = null;
  if (window.Device) { Device.torch(false); Device.keepAwake(false); }
  arCamera(false);
}

// Boutons à choix unique : [{ id, label }] ; le bouton actif porte la classe « on ».
function modeButtons(modes) {
  return `<div class="modes">${modes.map(([k, l]) => `<button class="mode" data-k="${k}">${l}</button>`).join('')}</div>`;
}
function bindModes(onPick) {
  const btns = [...document.querySelectorAll('.mode')];
  btns.forEach(b => b.onclick = () => {
    const was = b.classList.contains('on');
    btns.forEach(x => x.classList.remove('on'));
    if (!was) b.classList.add('on');
    onPick(was ? null : b.dataset.k);
  });
}

// ----- Lampe -----
function renderTorch() {
  renderPage(t('Lampe'), `<div class="tool">${window.Device && !Device.hasTorch() ? `<p class="empty">${t('Pas de flash sur ce téléphone')}</p>` : ''}
    <button class="mode hold" data-k="on">${icon('torch')}<span>${t('Allumer')}</span></button>
    ${modeButtons([['sos', 'SOS'], ['mountain', t('Détresse en montagne')]])}</div>`);
  const set = on => window.Device && Device.torch(on);
  bindModes(k => {
    const onBtn = document.querySelector('.mode[data-k="on"] span');
    if (onBtn) onBtn.textContent = k === 'on' ? t('Éteindre') : t('Allumer');
    stopPattern();
    set(false);
    if (window.Device) Device.keepAwake(!!k);
    if (k === 'on') set(true);
    if (k === 'sos') playPattern(morseSOS(250), set);
    if (k === 'mountain') playPattern(MOUNTAIN(1000), set);
  });
}

// ----- Sifflet -----
function renderWhistle() {
  renderPage(t('Sifflet'), `<div class="tool">
    <button class="hold" id="hold" aria-label="${t('Siffler (maintenir appuyé)')}">${icon('whistle')}</button>
    ${modeButtons([['sos', 'SOS'], ['mountain', t('Détresse en montagne')]])}</div>`);
  const loud = () => window.Device && Device.maxVolume();
  const hold = $('#hold');
  const down = e => { e.preventDefault(); stopPattern(); document.querySelectorAll('.mode').forEach(x => x.classList.remove('on')); loud(); whistleOn(true); hold.classList.add('on'); };
  const up = () => { whistleOn(false); hold.classList.remove('on'); };
  hold.addEventListener('pointerdown', down);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => hold.addEventListener(ev, up));
  bindModes(k => {
    stopPattern();
    if (window.Device) Device.keepAwake(!!k);
    if (!k) return;
    loud();
    playPattern(k === 'sos' ? morseSOS(300) : MOUNTAIN(1500), whistleOn);
  });
}

// ----- Éphéméride : soleil et lune -----
// Position du soleil : formules d'astronomie classiques (Astronomy Answers, J. Giesen),
// précises à une ou deux minutes près en France, quelques minutes près des pôles.
const RAD = Math.PI / 180, DAY = 864e5, J1970 = 2440588, J2000 = 2451545, OBL = RAD * 23.4397;
const toDays = d => d.valueOf() / DAY - 0.5 + J1970 - J2000;
const fromJulian = j => new Date((j + 0.5 - J1970) * DAY);
function sunTimes(date, lat, lon) {
  const lw = RAD * -lon, phi = RAD * lat, d = toDays(date);
  const n = Math.round(d - 0.0009 - lw / (2 * Math.PI));
  const ds = 0.0009 + lw / (2 * Math.PI) + n;
  const M = RAD * (357.5291 + 0.98560028 * ds);
  const L = M + RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + RAD * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(OBL) * Math.sin(L));
  const transit = j => J2000 + j + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const noon = transit(ds);
  const at = h => {
    const c = (Math.sin(h * RAD) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
    if (c < -1) return 'up';      // soleil toujours au-dessus de l'angle
    if (c > 1) return 'down';     // toujours en dessous
    const set = transit(0.0009 + (Math.acos(c) + lw) / (2 * Math.PI) + n);
    return [fromJulian(noon - (set - noon)), fromJulian(set)];
  };
  return { noon: fromJulian(noon), sun: at(-0.833), civil: at(-6) };
}
// Phase de la lune : âge depuis une nouvelle lune de référence (6 janvier 2000), mois lunaire moyen.
const SYNODIC = 29.530588853;
function moonPhase(date) {
  const age = ((((date.valueOf() / DAY + J1970 - 2451550.1) / SYNODIC) % 1) + 1) % 1;
  const names = [t('Nouvelle lune'), t('Premier croissant'), t('Premier quartier'), t('Lune gibbeuse croissante'),
    t('Pleine lune'), t('Lune gibbeuse décroissante'), t('Dernier quartier'), t('Dernier croissant')];
  const idx = Math.floor(age * 8 + 0.5) % 8;
  const next = target => new Date(date.valueOf() + ((target - age + 1) % 1) * SYNODIC * DAY);
  return { age, name: names[idx], lit: (1 - Math.cos(2 * Math.PI * age)) / 2, full: next(0.5), newMoon: next(0) };
}
// Lever, passage au plus haut et coucher de la lune : position simplifiée (termes principaux de Meeus),
// hauteur calculée toutes les 10 minutes sur la journée locale, croisements de l'horizon interpolés.
// Le lever compte quand le haut du disque apparaît (hauteur géocentrique +0,125°, parallaxe et réfraction comprises).
function moonAltitude(date, lat, lon) { return moonPos(date, lat, lon)[0]; }
// [hauteur en degrés, angle horaire en degrés entre −180 et 180 (0 : plein sud, passage au plus haut),
//  azimut en degrés depuis le nord vers l'est].
function moonPos(date, lat, lon) {
  const d = toDays(date), lw = RAD * -lon, phi = RAD * lat;
  const L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.229350 * d);
  const D = RAD * (297.850 + 12.190749 * d), Ms = RAD * (357.529 + 0.98560028 * d);
  // Longitude : équation du centre, évection, variation, équation annuelle, réduction à l'écliptique.
  const l = L + RAD * (6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D)
    + 0.214 * Math.sin(2 * M) - 0.186 * Math.sin(Ms) - 0.114 * Math.sin(2 * F));
  const b = RAD * (5.128 * Math.sin(F) + 0.281 * Math.sin(M + F) + 0.278 * Math.sin(M - F) + 0.173 * Math.sin(2 * D - F));
  const ra = Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l));
  const dec = Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l));
  const H = RAD * (280.16 + 360.9856235 * d) - lw - ra;
  return [Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD,
    ((H / RAD) % 360 + 540) % 360 - 180, azimuth(H, dec, phi)];
}
// Azimut depuis le nord vers l'est, en degrés, d'après l'angle horaire et la déclinaison (radians).
function azimuth(H, dec, phi) {
  return (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / RAD + 540) % 360;
}
// Soleil à un instant (mêmes formules que sunTimes) : [hauteur, azimut] en degrés.
function sunPos(date, lat, lon) {
  const d = toDays(date), lw = RAD * -lon, phi = RAD * lat;
  const M = RAD * (357.5291 + 0.98560028 * d);
  const L = M + RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + RAD * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(OBL) * Math.sin(L)), ra = Math.atan2(Math.sin(L) * Math.cos(OBL), Math.cos(L));
  const H = RAD * (280.16 + 360.9856235 * d) - lw - ra;
  return [Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD, azimuth(H, dec, phi)];
}
function moonTimes(day, lat, lon) {
  const t0 = new Date(day); t0.setHours(0, 0, 0, 0);
  const H0 = 0.125, step = 10 * 60000, out = { rise: null, set: null, transit: null };
  const a = [], ha = [];
  for (let i = -1; i <= 145; i++) { const [h, H] = moonPos(new Date(t0.getTime() + i * step), lat, lon); a.push(h - H0); ha.push(H); }
  // a[k] : hauteur à t0 + (k − 1) × 10 min ; la journée va de k = 1 à k = 145.
  const at = k => new Date(t0.getTime() + (k - 1) * step);
  for (let k = 2; k <= 145; k++) {
    const p = a[k - 1], h = a[k], f = p / (p - h);
    if (p < 0 && h >= 0 && !out.rise) out.rise = new Date(at(k - 1).getTime() + step * f);
    if (p >= 0 && h < 0 && !out.set) out.set = new Date(at(k - 1).getTime() + step * f);
    // Passage au plus haut : l'angle horaire passe de négatif à positif (lune plein sud), lune au-dessus de l'horizon.
    if (ha[k - 1] < 0 && ha[k] >= 0 && ha[k] - ha[k - 1] < 90 && !out.transit) {
      const tt = new Date(at(k - 1).getTime() + step * -ha[k - 1] / (ha[k] - ha[k - 1]));
      if (moonAltitude(tt, lat, lon) > 0) out.transit = tt;
    }
  }
  return out;
}
function moonSvg(age) {
  // Partie éclairée : demi-disque + ellipse dont la largeur suit la phase.
  const k = Math.cos(2 * Math.PI * age), waxing = age < 0.5;
  const rx = Math.abs(k) * 40;
  const side = waxing ? 1 : 0, inner = k > 0 ? (waxing ? 0 : 1) : (waxing ? 1 : 0);
  return `<svg class="moon" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="40" class="dark"/>
    <path class="lit" d="M0 -40 A40 40 0 0 ${side} 0 40 A${rx} 40 0 0 ${inner} 0 -40Z"/></svg>`;
}

function renderSun() {
  renderPage(t('Éphéméride'), `<div class="tool sky" id="sky"><p class="empty">${t('Recherche GPS…')}</p></div>`);
  const draw = s => {
    if (s.lat == null) { if (!s.perm) $('#sky').innerHTML = `<p class="empty">${t('Position non autorisée')}</p>`; return; }
    const now = new Date(), noonToday = new Date(now); noonToday.setHours(12, 0, 0, 0);
    const so = sunTimes(noonToday, s.lat, s.lon), m = moonPhase(now), mt = moonTimes(now, s.lat, s.lon);
    const hm = d => d ? fmtTime(d) : '—';
    const times = list => `<div class="ustats n3">${list.map(([v, l]) => uiStat(l, v)).join('')}</div>`;
    // En haut : temps restant avant le prochain coucher ou lever du soleil.
    // Demi-arc (2.59) : course du soleil le jour, du coucher au lever la nuit, comme sur l'accueil.
    let big = '';
    if (Array.isArray(so.sun)) {
      const [rise, set] = so.sun;
      const tomorrow = new Date(noonToday.getTime() + DAY), t2 = sunTimes(tomorrow, s.lat, s.lon).sun;
      const t0 = sunTimes(new Date(noonToday.getTime() - DAY), s.lat, s.lon).sun;
      const arc = (f, ms, l, nuit) => `<div class="gauge sun-big${nuit ? ' nuit' : ''}">${sunArc(f, fmtDur(ms))}<span>${l}</span></div>`;
      big = now < rise ? (Array.isArray(t0) ? arc((now - t0[1]) / (rise - t0[1]), rise - now, t('avant le lever du soleil'), true) : `<b>${fmtDur(rise - now)}</b><span>${t('avant le lever du soleil')}</span>`)
        : now < set ? arc((now - rise) / (set - rise), set - now, t('avant le coucher du soleil'), false)
        : Array.isArray(t2) ? arc((now - set) / (t2[0] - set), t2[0] - now, t('avant le lever du soleil'), true) : `<b>${t('Nuit')}</b>`;
    } else big = `<b>${so.sun === 'up' ? t('Jour polaire') : t('Nuit polaire')}</b>`;
    const sunRow = `<h2 class="wx-h">${t('Soleil')}</h2>
      ${times(Array.isArray(so.sun) ? [[hm(so.sun[0]), t('Lever')], [hm(so.noon), t('Zénith')], [hm(so.sun[1]), t('Coucher')]] : [['—', t('Lever')], [hm(so.noon), t('Zénith')], ['—', t('Coucher')]])}
      <div class="plist">${listRow({ title: t('Durée du jour'), ic: 'sun', val: Array.isArray(so.sun) ? fmtDur(so.sun[1] - so.sun[0]) : '—' })}
      ${listRow({ title: t('Fin du crépuscule civil'), ic: 'clock', val: Array.isArray(so.civil) ? fmtTime(so.civil[1]) : '—' })}</div>`;
    const day = d => d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
    const moonRow = `<h2 class="wx-h">${t('Lune')}</h2>
      ${times([[hm(mt.rise), t('Lever§lune')], [hm(mt.transit), t('Zénith')], [hm(mt.set), t('Coucher§lune')]])}
      <div class="plist"><div class="prow">${moonSvg(m.age).replace('class="moon"', 'class="moon astro-i"')}<span>${t('Phase')}<small>${m.name}</small></span><b class="rv">${t('{n} %', { n: Math.round(m.lit * 100) })}</b></div>
      ${[[t('Pleine lune'), m.full], [t('Nouvelle lune'), m.newMoon]].sort((x, y) => x[1] - y[1]).map(([n, d]) => listRow({ title: n, sub: t('vers le {date}', { date: day(d) }), ic: 'moon' })).join('')}</div>`;
    $('#sky').innerHTML = `<div class="sky-big">${big}</div>${sunRow}${moonRow}`;
  };
  onFix = draw;
  if (window.Offline) Offline.start();
}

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
  onFix = s => {
    if (s.lat != null && (!pos || Math.abs(s.lat - pos.lat) + Math.abs(s.lon - pos.lon) > 0.01)) { pos = { lat: s.lat, lon: s.lon }; compute(); }
    if (s.d != null && s.d !== decl) { decl = s.d; paint(); }
    cal = !s.cal;
    if (!s.m) return;
    target = s.m;
    paint();
  };
  // Dernière position connue, pour dessiner le ciel avant le premier point GPS.
  const der = window.Offline && Offline.derniere ? String(Offline.derniere()).split(',').map(Number) : [];
  if (der.length === 2 && der.every(isFinite)) { pos = { lat: der[0], lon: der[1] }; compute(); }
  paint();
  if (window.Offline) Offline.start();
}

// ----- Foudre -----
// Distance : secondes entre l'éclair et le tonnerre, divisées par 3, donnent des kilomètres (info.gouv.fr).
// 10 secondes ou moins : orage dangereusement proche (IRM, Belgique).
let flashAt = null, strikes = [];
function renderLightning() {
  flashAt = null;
  renderPage(t('Foudre'), `<div class="tool">
    <div class="strike"><button class="big" id="flash" aria-pressed="false">${icon('bolt')}${t('Éclair')}</button><button class="big" id="thunder" disabled>${icon('voix')}${t('Tonnerre')}</button></div>
    <div id="strikes"></div></div>`);
  const draw = () => {
    const l = strikes.slice(0, 6).map((x, i) => {
      const prev = strikes[i + 1];
      const trend = prev && Math.abs(x.s - prev.s) >= 1 ? ` · ${x.s < prev.s ? t('se rapproche') : t('s\'éloigne')}` : '';
      if (i) return `<div class="prow"><span>${fmtTime(x.at)}<small>${num(x.s, 1)} s${trend}</small></span><b class="rv${x.s <= 10 ? ' n3' : ''}">${num(x.s / 3, 1)} km</b></div>`;
      return `<div class="hit last${x.s <= 10 ? ' danger' : ''}"><b>${num(x.s / 3, 1)} km</b>
        <span>${num(x.s, 1)} s · ${fmtTime(x.at)}${trend}</span>
        ${x.s <= 10 ? `<p>${t('Orage dangereusement proche : mettez-vous à l\'abri')}</p>` : ''}</div>`;
    });
    $('#strikes').innerHTML = (l[0] || '') + (l.length > 1 ? `<div class="plist">${l.slice(1).join('')}</div>` : '');
  };
  $('#flash').onclick = () => { flashAt = Date.now(); $('#thunder').disabled = false; $('#flash').classList.add('on'); $('#flash').setAttribute('aria-pressed', 'true'); };
  $('#thunder').onclick = () => {
    if (!flashAt) return;
    strikes.unshift({ s: (Date.now() - flashAt) / 1000, at: new Date() });
    flashAt = null;
    $('#thunder').disabled = true;
    $('#flash').classList.remove('on');
    $('#flash').setAttribute('aria-pressed', 'false');
    draw();
  };
  draw();
}

// ----- Ébullition de l'eau -----
// Ébullition franche (à gros bouillons) : 1 minute, 3 minutes au-dessus d'environ 2 000 m (chapitre Eau, CDC).
function renderBoil() {
  renderPage(t('Ébullition'), `<div class="tool">
    ${meter('boilm', 'left', t('restant'))}
    ${uiSeg(t('Altitude'), [['1', t('Moins de 2 000 m · 1\u00a0min')], ['3', t('Plus de 2 000 m · 3\u00a0min')]], '1', 'k')}
    <button class="btn solid wide" id="boilgo">${t('Démarrer')}</button>
    <div class="plist"><div class="prow">${pic('alt')}<span>${t('Altitude')}</span><b class="rv" id="boilalt">—</b></div></div></div>`);
  // Pendant le décompte, tick le recalcule : la durée choisie et la durée décomptée restent les mêmes.
  let minutes = 1, chosen = false, tick = null;
  const pick = k => {
    document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.k === String(k)));
    minutes = k;
    if (boilTimer) tick();
    else { $('#left').textContent = `${k}:00`; meterSet('boilm', 1); }
  };
  pick(1);
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { chosen = true; pick(+b.dataset.k); });
  onFix = s => {
    if (s.alt == null || chosen) return;
    $('#boilalt').textContent = `${Math.round(s.alt)} m`;
    // Une altitude qui change en cours de route peut allonger le décompte, jamais le raccourcir.
    const k = s.alt > 2000 ? 3 : 1;
    if (k !== minutes && !(boilTimer && k < minutes)) pick(k);
  };
  if (window.Offline) Offline.start();
  $('#boilgo').onclick = () => {
    if (boilTimer) { clearInterval(boilTimer); boilTimer = null; $('#boilgo').textContent = t('Démarrer'); pick(minutes); if (window.Device) Device.keepAwake(false); return; }
    const t0 = Date.now();
    $('#boilgo').textContent = t('Arrêter');
    if (window.Device) Device.keepAwake(true);
    beep(0);
    let said = minutes, total = minutes;
    announce(t('Ébullition lancée, {n} minute|Ébullition lancée, {n} minutes', { n: minutes }));
    const tickBoil = () => {
      const left = Math.max(0, t0 + minutes * 60000 - Date.now()), sec = Math.ceil(left / 1000);
      $('#left').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      meterSet('boilm', left / (minutes * 60000));
      // Annonce à chaque minute entière restante, puis à la fin.
      const m = Math.ceil(sec / 60);
      if (minutes !== total) { total = minutes; said = m + 1; }
      if (left > 0 && m < said) { said = m; announce(t('{n} minute restante|{n} minutes restantes', { n: m })); }
      if (left > 0) return;
      clearInterval(boilTimer); boilTimer = null;
      announce(t('Ébullition terminée'));
      $('#left').textContent = t('Terminé');
      $('#boilgo').textContent = t('Démarrer');
      if (window.Device) Device.keepAwake(false);
      navigator.vibrate?.([400, 200, 400, 200, 400]);
      beep(3);
    };
    tick = tickBoil;
    boilTimer = setInterval(tickBoil, 250);
    tickBoil();
  };
}

// ----- Niveau à bulle -----
// Inclinaisons venant de Sensors.java : p (avant-arrière, négatif quand le haut se lève),
// r (gauche-droite, positif quand le bord droit descend). La bulle monte vers le côté le plus haut.
function renderLevel() {
  renderPage(t('Niveau à bulle'), `<div class="tool">
    <div class="level" id="level"><i class="cross"></i><i class="ring"></i><b id="bubble"></b></div>
    <div class="tube" id="tube" hidden><i class="mark"></i><b id="tbubble"></b></div>
    <p class="hdg"><b id="tilt">—</b></p>
    <p class="hsub" id="tiltsub"></p>
    <div class="ustats" id="tiltax">${uiStat(t('Avant-arrière'), '—', { id: 'tiltp' })}${uiStat(t('Gauche-droite'), '—', { id: 'tiltr' })}</div></div>`);
  let sp = 0, sr = 0, first = true, se = 0, firstE = true;
  onFix = s => {
    if (s.p == null) return;
    // Téléphone posé sur une tranche (écran à plus de 45° de l'horizontale) : niveau tubulaire.
    const u = s.u;
    if (u && Math.abs(u[2]) < 0.7) {
      const a = Math.atan2(u[0], u[1]) / RAD;   // 0 : téléphone debout ; ±90 : couché sur la grande tranche
      const q = Math.round(a / 90), dev = a - q * 90;
      se = firstE ? dev : se * 0.7 + dev * 0.3;
      firstE = false; first = true;
      const side = Math.abs(q) % 2 === 1;      // tube vertical à l'écran quand le téléphone est couché sans rotation d'écran
      $('#level').hidden = $('#tiltax').hidden = true;
      const tube = $('#tube');
      tube.hidden = false;
      tube.classList.toggle('vert', side);
      const lim = 10, off = Math.max(-1, Math.min(1, se / lim)) * 42 * (q < 0 ? -1 : 1);
      $('#tbubble').style.transform = side ? `translateY(${off * 3}px)` : `translateX(${off * 3}px)`;
      const ok = Math.abs(se) < 0.5;
      tube.classList.toggle('flat', ok);
      $('#tilt').textContent = ok ? t('À niveau') : `${num(Math.abs(se), 1)}°`;
      $('#tiltsub').textContent = t('Sur la tranche · pente {n} %', { n: num(Math.abs(Math.tan(se * RAD) * 100), 1) });
      return;
    }
    $('#level').hidden = $('#tiltax').hidden = false;
    $('#tube').hidden = true;
    firstE = true;
    // Léger lissage pour une bulle stable.
    sp = first ? s.p : sp * 0.7 + s.p * 0.3;
    sr = first ? s.r : sr * 0.7 + s.r * 0.3;
    first = false;
    const lim = 15, k = 150 / lim; // 15° amènent la bulle près du bord
    const clamp = v => Math.max(-lim * 1.15, Math.min(lim * 1.15, v));
    $('#bubble').style.transform = `translate(${-clamp(sr) * k}%, ${clamp(sp) * k}%)`;
    const tilt = Math.acos(Math.cos(sp * RAD) * Math.cos(sr * RAD)) / RAD;
    const flat = tilt < 1;
    $('#level').classList.toggle('flat', flat);
    $('#tilt').textContent = flat ? t('À niveau') : `${num(tilt, 1)}°`;
    $('#tiltsub').textContent = t('Pente {n} %', { n: Math.round(Math.tan(tilt * RAD) * 100) });
    $('#tiltp').textContent = `${num(Math.abs(sp), 1)}°`;
    $('#tiltr').textContent = `${num(Math.abs(sr), 1)}°`;
  };
  if (window.Offline) Offline.startMotion();
}

// ----- Podomètre -----
// Sessions : cumul de pas tenu par StepLog.java (il survit au redémarrage du téléphone) ; le cumul au départ
// est gardé, la différence s'affiche. Historique par jour : relevé du compteur toutes les heures (StepLog.java).
const pedoDist = (n, len) => { const m = n * len / 100; return m >= 1000 ? `${num(m / 1000, 2)} km` : `${Math.round(m)} m`; };
const pedoWhen = at => t('{jour} à {heure}', { jour: pedoDay(at), heure: fmtTime(new Date(at)) });
const pedoDay = at => new Date(at).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
function renderPedometer() {
  const st = store.get('pedo', { len: 70 });
  renderPage(t('Podomètre'), `<div class="tool">
    ${meter('stepm', 'steps', t('pas'))}
    <div class="ustats">${uiStat(t('Distance'), '—', { id: 'pdist' })}${uiStat(t('Début'), '—', { id: 'psince' })}${uiStat(t('Fin'), '—', { id: 'pend' })}</div>
    <p class="wx-err" id="perr" hidden></p>
    <button class="btn solid wide" id="pgo"></button>
    <div class="plist"><label class="prow">${pic('ruler')}<span>${t('Longueur de pas')}</span><b class="rv"><input id="plen" type="number" inputmode="numeric" min="30" max="150" value="${st.len}" aria-label="${t('Longueur de pas en centimètres')}"> cm</b></label></div></div>
    <div class="notes"><div id="pdays"></div><div id="psess"></div></div>`);
  let cum = null;
  const days = () => { try { return JSON.parse(window.Steps && Steps.days ? Steps.days() : '{}'); } catch { return {}; } };
  const lists = () => {
    const s = store.get('pedo', { len: 70 });
    const d = days(), keys = Object.keys(d).sort().reverse();
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const dayName = k => k === today ? t('Aujourd\x27hui') : fromYmd(k).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
    $('#pdays').innerHTML = keys.length ? `<h2 class="wx-h">${t('Par jour')}</h2><div class="plist">${keys.map(k =>
      `<div class="prow"><span>${dayName(k)}</span><small>${t('{n} pas', { n: d[k].toLocaleString(LOCALE) })} · ${pedoDist(d[k], s.len)}</small></div>`).join('')}</div>` : '';
    const ss = store.get('pedoSess', []);
    $('#psess').innerHTML = ss.length ? `<h2 class="wx-h">${t('Sessions')}</h2><div class="plist">${ss.map(([a, b, n]) =>
      `<div class="prow"><span>${new Date(a).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })}<small>${fmtTime(new Date(a))} → ${new Date(b).toDateString() === new Date(a).toDateString() ? '' : new Date(b).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }) + ' '}${fmtTime(new Date(b))}</small></span>
      <small>${t('{n} pas', { n: n.toLocaleString(LOCALE) })} · ${pedoDist(n, s.len)}</small></div>`).join('')}</div>` : '';
  };
  const draw = () => {
    const s = store.get('pedo', { len: 70 });
    $('#pgo').innerHTML = s.run ? t('Arrêter') : `${icon('play')}${t('Démarrer')}`;
    $('#pgo').classList.toggle('solid', !s.run);
    const n = s.run ? (cum != null ? Math.max(0, cum - s.c0) : 0) : s.n || 0;
    $('#steps').textContent = n.toLocaleString(LOCALE);
    meterSet('stepm', n / 10000);
    $('#pdist').textContent = s.start ? pedoDist(n, s.len) : '—';
    [['#psince', s.start], ['#pend', !s.run && s.end]].forEach(([id, at]) => {
      $(id).textContent = at ? fmtTime(new Date(at)) : '—';
      $(id + 'n').textContent = at ? pedoDay(at) : '';
    });
  };
  window.onSteps = r => {
    if (!$('#steps')) return;
    $('#perr').hidden = r.has && r.perm;
    $('#perr').textContent = !r.has ? t('Pas de compteur de pas sur ce téléphone') : t('Activité physique non autorisée');
    if (r.cum == null) return;
    const first = cum == null;
    cum = r.cum;
    const s = store.get('pedo', { len: 70 });
    // Ancien podomètre (version 1.53 et avant) : total du téléphone au départ → session en cours sur le cumul.
    if (s.base != null) {
      s.run = true;
      s.c0 = cum - (r.total >= s.base ? r.total - s.base : 0);
      delete s.base;
      store.set('pedo', s);
    }
    draw();
    if (first || !s.lastList || Date.now() - s.lastList > 60e3) { lists(); s.lastList = Date.now(); store.set('pedo', s); }
  };
  $('#plen').onchange = () => {
    const s = store.get('pedo', { len: 70 });
    s.len = Math.max(30, Math.min(150, +$('#plen').value || 70));
    store.set('pedo', s);
    draw();
    lists();
  };
  $('#pgo').onclick = () => {
    const s = store.get('pedo', { len: 70 });
    if (cum == null && window.Steps) return;
    const c = cum ?? 0;
    if (s.run) {
      s.run = false;
      s.end = Date.now();
      s.n = Math.max(0, c - s.c0);
      store.set('pedoSess', [[s.start, s.end, s.n], ...store.get('pedoSess', [])].slice(0, 50));
    } else {
      Object.assign(s, { run: true, c0: c, start: Date.now(), end: null, n: 0 });
    }
    store.set('pedo', s);
    draw();
    lists();
  };
  draw();
  lists();
  if (window.Steps) Steps.start();
}

// ----- Antennes-relais -----
const bars = level => `<svg class="bars" viewBox="0 0 24 20" aria-hidden="true">${[0, 1, 2, 3].map(i =>
  `<rect x="${i * 6 + 1}" y="${16 - i * 5}" width="4" height="${4 + i * 5}" rx="1" class="${i < level ? 'on' : ''}"/>`).join('')}</svg>`;
let cellTimer = null;
function renderCells() {
  renderPage(t('Antennes-relais'), `<div class="tool cells" id="cells"><p class="empty">${t('Recherche…')}</p></div><div id="antprob"></div><div class="notes" id="antnear"></div>`);
  const sAnt = store.get('ant', null);
  const pos = () => lastFix || (sAnt ? { lat: sAnt.lat, lon: sAnt.lon, center: true } : null);
  const goBind = el => el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const [la, lo] = b.dataset.go.split(','); goToward(b.dataset.n, +la, +lo); });
  const siteSub = (x, op) => [x.ops.filter(([o]) => !op || o === op).map(([o, g]) => `${o} ${g}`).join(' · '), x.h ? `${x.h} m` : ''].filter(Boolean).join(' · ');
  const siteRow = (x, from, op) => `<button class="prow place" data-go="${x.lat},${x.lon}" data-n="${escapeHtml(x.lieu || t('Antenne'))}"><span><b>${escapeHtml(x.lieu || t('Antenne'))}</b><small>${escapeHtml(siteSub(x, op))}</small></span>
    <span class="pd"><b>${x.d < 30 ? t('Ici') : fmtDist(x.d)}</b><small>${x.d < 30 ? '' : dDir(from, x)}</small></span></button>`;
  const near = () => {
    const box = $('#antnear');
    if (!box) return;
    const from = pos(), s = store.get('ant', null), op = store.get('antOp', '');
    let h = '';
    if (s && from) {
      const all = antNear(from), ops = ANT_OPS.map(([o]) => o).filter(o => all.some(x => x.ops.some(([p]) => p === o)));
      const list = op ? all.filter(x => x.ops.some(([p]) => p === op)) : all;
      h += `<h2 class="wx-h">${t('Autour de moi')} <small>${list.length}</small></h2>`
        + `<div class="chips">${['', ...ops].map(o => `<button class="chip${o === op ? ' on' : ''}" data-aop="${o}">${o || t('Tous')}</button>`).join('')}</div>`
        + `<div class="plist">${list.slice(0, 40).map(x => siteRow(x, from, op)).join('')}</div>`
        + `<p class="attrib">ANFR · ${dataWhen(s.at)}${from.center ? ` · ${t('distances depuis le point téléchargé')}` : ''}</p>`;
    }
    box.innerHTML = h + dataButton('antennes', s, t('Télécharger les antennes autour de moi'));
    box.querySelectorAll('[data-aop]').forEach(b => b.onclick = () => { store.set('antOp', b.dataset.aop); near(); });
    goBind(box);
    dataBind(antDownload);
  };
  let probKey = '';
  const draw = () => {
    if (!$('#cells')) return;
    if (!window.Cells) { $('#cells').innerHTML = `<p class="empty">${t('Aucune antenne captée')}</p>`; return; }
    const r = JSON.parse(Cells.read());
    if (!r.perm) { $('#cells').innerHTML = `<p class="empty">${t('Position non autorisée')}</p>`; return; }
    const list = r.cells.sort((a, b) => (b.reg - a.reg) || (b.level - a.level));
    if (!list.length) { $('#cells').innerHTML = `<p class="empty">${t('Aucune antenne captée')}</p>`; return; }
    const dist = c => c.min == null ? '' : ` · ${t('{min} à {max} km', { min: num(c.min / 1000, 2), max: num(c.max / 1000, 2) })}`;
    $('#cells').innerHTML = list.map((c, i) => `<div class="cell${c.reg ? ' reg' : ''}">${bars(c.level)}
      <div><b>${c.type}${c.reg && (c.op || r.op) ? ' · ' + escapeHtml(c.op || r.op) : ''}</b>
      <span>${t('{n} %', { n: c.level * 25 })}${c.dbm != null ? ` · ${c.dbm} dBm` : ''}${dist(c)}${c.reg ? ` · ${t('utilisée')}` : ''}</span></div></div>`).join('');
    // Antenne utilisée : site probable d'après l'opérateur, la génération et la distance.
    const from = pos(), reg = list.find(c => c.reg);
    const prob = from && reg ? antProbable(from, reg, r.op) : [];
    const key = prob.map(x => `${x.lat},${x.lon},${Math.round(x.d / 10)}`).join('|');
    if (key === probKey) return;
    probKey = key;
    $('#antprob').innerHTML = prob.length ? `<h2 class="wx-h">${prob.length > 1 ? t('Antenne utilisée, probablement l\'une de celles-ci') : t('Antenne utilisée, probablement')}</h2><div class="plist">${prob.map(x => siteRow(x, from, antOp(reg.op || r.op))).join('')}</div>` : '';
    goBind($('#antprob'));
  };
  draw();
  near();
  cellTimer = setInterval(draw, 2000);
  mapFix(() => { if (location.hash.startsWith('#/antennes')) { probKey = ''; near(); draw(); } });
}

// ----- Satellites -----
const SAT_ORIGIN = {
  Galileo: t('Union européenne'), GPS: t('États-Unis'), GLONASS: t('Russie'), BeiDou: t('Chine'),
  QZSS: t('Japon'), NavIC: t('Inde'), SBAS: t('Correction de précision (EGNOS en Europe)'),
};
function renderSats() {
  renderPage(t('Satellites'), `<div class="tool cells" id="satbox"><p class="empty">${t('Recherche GPS…')}</p></div>`);
  onFix = s => {
    const l = satList(s);
    if (!l.length) { $('#satbox').innerHTML = `<p class="empty">${s.perm === false ? t('Position non autorisée') : t('Recherche GPS…')}</p>`; return; }
    const used = l.reduce((a, x) => a + x.used, 0), seen = l.reduce((a, x) => a + x.seen, 0);
    $('#satbox').innerHTML = meter('satm', 'satn', t('utilisés / captés'), '', seen ? used / seen : 0).replace('>—<', `>${used} / ${seen}<`) +
      `<div class="plist">${l.map(x => `<div class="prow">${bars(Math.max(0, Math.min(4, Math.round((x.sig - 20) / 6))))}
        <span>${x.n}${x.used ? ` · ${t('utilisé')}` : ''}<small>${SAT_ORIGIN[x.n] || ''}</small><small>${t('signal moyen {n} dB-Hz', { n: Math.round(x.sig) })}</small></span><b class="rv">${x.used} / ${x.seen}</b></div>`).join('')}</div>`;
  };
  if (window.Offline) Offline.start();
}

