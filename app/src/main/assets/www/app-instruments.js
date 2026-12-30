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
// Outil qui attend la position (soleil, ébullition) ; les autres fichiers le changent par onFixSet.
let onFix = null;
function onFixSet(f) { onFix = f; }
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
// Son du morse (app-conversions.js), coupé par stopTools à chaque changement de page.
let tone = null;
function toneOn(on) {
  if (on && !tone) {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 700; g.gain.value = 0.6;
    o.connect(g).connect(audio.destination);
    o.start();
    tone = { stop: () => { o.stop(); g.disconnect(); } };
  } else if (!on && tone) { tone.stop(); tone = null; }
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
let cellTimer = null; // antennes (app-signaux.js), arrêté par stopTools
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
  if (window.arCamera) arCamera(false); // app-ciel.js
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

// Dates du podomètre (app-podometre.js) et de la page Sauvegarde.
const pedoWhen = at => t('{jour} à {heure}', { jour: pedoDay(at), heure: fmtTime(new Date(at)) });
const pedoDay = at => new Date(at).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
