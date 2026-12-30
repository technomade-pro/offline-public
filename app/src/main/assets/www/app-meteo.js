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
function wsym(code, when, lat, lon) {
  const sym = wmo(code)[1];
  if (code == null || code > 2 || lat == null) return icon(sym);
  const t = new Date(when), noon = new Date(t); noon.setHours(12, 0, 0, 0);
  const sun = sunTimes(noon, lat, lon).sun;
  const night = sun === 'down' || (Array.isArray(sun) && (t < sun[0] || t > sun[1]));
  return icon(night ? (code === 0 ? 'wx-moon' : code === 1 ? 'wx-moon-cloud' : 'wx-cloud') : sym);
}
const r0 = v => v == null ? '—' : Math.round(v);
let weatherBusy = false;
const weatherBusySet = v => { weatherBusy = v; };

// Villes favorites : [{ id, name, sub, lat, lon }] ; prévisions gardées dans « wxc_<id> ».
const cities = () => store.get('cities', []);
// Prévision utilisable : la position, les heures et les jours, et pour au moins la moitié d'entre eux le temps et la température.
// Le reste (vent, pluie, ressenti) peut manquer. Même règle que Prevision.java, qui la vérifie avant d'enregistrer ma position.
const serieOk = (s, date, champs) => !!s && Array.isArray(s.time) && s.time.length > 0 && s.time.every(x => typeof x === 'string' && date.test(x))
  && champs.every(c => Array.isArray(s[c]) && s[c].slice(0, s.time.length).filter(Number.isFinite).length * 2 >= s.time.length);
const previsionOk = d => !!d && Number.isFinite(d.latitude) && Number.isFinite(d.longitude)
  && serieOk(d.hourly, /^\d{4}-\d\d-\d\dT\d\d:\d\d$/, ['weather_code', 'temperature_2m'])
  && serieOk(d.daily, /^\d{4}-\d\d-\d\d$/, ['weather_code', 'temperature_2m_max', 'temperature_2m_min']);

// Réponses de Weather.java, gardées ici pour servir aussi l'accueil et la Synchronisation ; les pages sont dans app-previsions.js.
window.onWeatherMany = r => {
  // Réponse incomplète : un échec, rien n'est enregistré. Villes : seules les bonnes le sont, et la synchronisation le dit.
  const bonnes = r.error || !Array.isArray(r.data) ? [] : r.data.map(d => previsionOk(d) ? d : null), manque = !bonnes.length || bonnes.includes(null);
  if (!r.error && (r.key === 'route' ? manque : !bonnes.some(Boolean))) r = { key: r.key, error: 'reseau' };
  if (r.key === 'route') return window.meteoTrajet && meteoTrajet(r);
  weatherBusy = false;
  if (r.key === 'cities') refreshMark('villes', !r.error && !manque, r.error ? t('Pas de connexion') : manque ? t('Réponse incomplète') : `${t('À jour')} (${cities().length})`);
  if (!r.error) {
    if (r.key === 'cities') cities().forEach((c, i) => bonnes[i] && store.set('wxc_' + c.id, { at: r.at, data: bonnes[i] }));
    else store.set('wxc_' + r.key.slice(5), { at: r.at, data: bonnes[0] });
  }
  if (window.meteoVilles) meteoVilles(r);
};
window.onWeather = res => {
  weatherBusy = false;
  refreshMark('meteo', !res.error, res.error === 'position' ? t('Position inconnue') : res.error ? t('Pas de connexion') : t('À jour'));
  tick();
  if (window.meteoPage) meteoPage(res);
};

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
const WX_KIND = c => c == null ? '' : c >= 95 ? 'orage' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'neige' : [56, 57, 66, 67].includes(c) ? 'verglas'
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
    // Temps inconnu à cette heure : celui de l'heure d'avant, pour ne pas annoncer à tort une fin ou le soleil.
    let k = WX_KIND(H.weather_code[i]) || (hs.length ? hs[hs.length - 1].k : 'nuages');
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
// null aussi si la prévision gardée est abîmée ou incomplète.
function ownForecast() {
  try { const raw = window.Meteo ? Meteo.load() : ''; const d = raw ? JSON.parse(raw).data : null; return previsionOk(d) ? d : null; } catch { return null; }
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

