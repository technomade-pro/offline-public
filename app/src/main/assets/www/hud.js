// Tableau de bord (2.0.38) : valeurs en direct à gauche de l'accueil, glisser d'un écran à l'autre.
// Le GPS et la boussole ne tournent que lorsque le tableau de bord est à l'écran.
// Tuiles : [clé, icône, libellé, page ouverte par un appui, pleine largeur].
const HUD_TILES = [
  ['cap', 'compass', 'Cap', '#/boussole'],
  ['alt', 'alt', 'Altitude', '#/boussole'],
  ['pos', 'pin', 'Position', '#/boussole', 1],
  ['pres', 'gauge', 'Pression', '#/meteo'],
  ['soleil', 'soleil', 'Soleil', '#/soleil'],
  ['vit', 'speed', 'Vitesse', '#/vitesse'],
  ['bat', 'battery', 'Batterie', '#/'],
  ['sat', 'satellite', 'Satellites', '#/satellites'],
  ['pas', 'steps', 'Pas du jour', '#/podometre'],
];
const HUD_DEFAULT = ['cap', 'alt', 'pos', 'pres', 'soleil', 'vit'];
// Ordre et choix : [[clé, affichée], …] ; les tuiles ajoutées plus tard arrivent éteintes à la fin.
function hudConf() {
  const saved = store.get('hud', null);
  const base = saved || HUD_TILES.map(([k]) => [k, HUD_DEFAULT.includes(k)]);
  const keys = HUD_TILES.map(([k]) => k);
  const list = base.filter(([k]) => keys.includes(k));
  keys.forEach(k => { if (!list.some(([x]) => x === k)) list.push([k, false]); });
  if (!saved) list.sort((a, b) => (HUD_DEFAULT.indexOf(a[0]) + 99) % 99 - (HUD_DEFAULT.indexOf(b[0]) + 99) % 99);
  return list;
}
const hudTile = k => HUD_TILES.find(x => x[0] === k);
let hudS = {}, hudTimer = null, hudDraw = 0;

// Valeurs d'une tuile : [valeur, ligne du dessous] ; null quand le téléphone ne peut pas la donner.
function hudValue(k) {
  const s = hudS, fix = s.lat != null, now = Date.now();
  const gps = s.perm === false ? t('Position non autorisée') : t('Recherche GPS…');
  switch (k) {
    case 'cap': {
      if (s.h == null) return ['—', ''];
      const h = s.d != null ? s.h + s.d : s.h;
      return [`${deg(h)}° ${DIRS[Math.round(deg(h) / 22.5) % 16]}`, s.d != null ? t('géographique') : t('magnétique')];
    }
    case 'alt': return fix && s.alt != null ? [`${Math.round(s.alt)} m`, s.acc != null ? `GPS ± ${Math.round(s.acc)} m` : 'GPS'] : ['—', fix ? '' : gps];
    case 'pos': {
      if (!fix) return ['—', gps];
      const age = Math.round((now - s.t) / 1000);
      return [`${num(Math.abs(s.lat), 5)} ${s.lat >= 0 ? 'N' : 'S'} · ${num(Math.abs(s.lon), 5)} ${s.lon >= 0 ? 'E' : t('O')}`,
        [s.acc != null ? `± ${Math.round(s.acc)} m` : '', age >= 10 ? t('il y a {duree}', { duree: age >= 120 ? Math.round(age / 60) + ' min' : age + ' s' }) : ''].filter(Boolean).join(' · ')];
    }
    case 'pres': {
      let b;
      try { b = window.Baro ? JSON.parse(Baro.data()) : null; } catch { b = null; }
      if (!b || !b.has) return null;
      if (!b.s.length) return ['—', t('Premier relevé')];
      const [tl, pl] = b.s[b.s.length - 1], target = tl - 3 * 3600e3;
      const past = b.s.filter(([at]) => Math.abs(at - target) <= 30 * 60e3).sort((a, c) => Math.abs(a[0] - target) - Math.abs(c[0] - target))[0];
      if (!past) return [`${Math.round(pl)} hPa`, ''];
      const dp = pl - past[1];
      return [`${Math.round(pl)} hPa`, t('{ecart} en 3 h', { ecart: `${dp >= 0 ? '↗ +' : '↘ −'}${num(Math.abs(dp), 1)}` }), dp <= -3 ? 'warn' : ''];
    }
    case 'soleil': {
      const p = fix ? s : lastFix;
      if (!p) return ['—', gps];
      const today = sunTimes(new Date(), p.lat, p.lon).sun;
      if (!Array.isArray(today)) return [today === 'up' ? t('Jour polaire') : t('Nuit polaire'), ''];
      const [lever, coucher] = today;
      if (now < lever) return [fmtTime(lever), t('lever dans {duree}', { duree: fmtDur(lever - now) })];
      if (now < coucher) return [fmtTime(coucher), t('coucher dans {duree}', { duree: fmtDur(coucher - now) })];
      const demain = sunTimes(new Date(now + 864e5), p.lat, p.lon).sun;
      return Array.isArray(demain) ? [fmtTime(demain[0]), t('lever demain')] : ['—', ''];
    }
    case 'vit': return s.v != null ? [`${Math.round(s.v * 3.6)} km/h`, s.c != null ? t('vers {dir}', { dir: DIRS[Math.round(deg(s.c) / 22.5) % 16] }) : ''] : ['—', fix ? t('à l\x27arrêt') : gps];
    case 'bat': {
      const b = window.Device && Device.battery ? Device.battery() : 0;
      return b ? [t('{n} %', { n: Math.abs(b) }), b < 0 ? t('en charge') : '', b > 0 && b <= 20 ? 'warn' : ''] : null;
    }
    case 'sat': {
      const l = satList(s);
      if (!l.length) return ['—', gps];
      return [`${l.reduce((n, x) => n + x.used, 0)} / ${l.reduce((n, x) => n + x.seen, 0)}`, t('utilisés / captés')];
    }
    case 'pas': {
      let d = {};
      try { d = JSON.parse(window.Steps && Steps.days ? Steps.days() : '{}'); } catch { }
      const n = d[ymd(new Date())] || 0;
      return [n.toLocaleString(LOCALE), t('pas')];
    }
  }
  return null;
}

function hudHtml() {
  const on = hudConf().filter(([, v]) => v).map(([k]) => hudTile(k)).filter(x => hudValue(x[0]));
  // Une tuile seule sur sa ligne prend toute la largeur.
  let col = 0;
  const cells = on.map((x, i) => {
    let wide = !!x[4];
    if (!wide && col === 0 && (!on[i + 1] || on[i + 1][4])) wide = true;
    col = wide ? 0 : (col + 1) % 2;
    return `<a class="hud-t${wide ? ' w' : ''}" href="${x[3]}" data-k="${x[0]}"><span class="hud-l">${icon(x[1])}${t(x[2])}</span><b class="hud-v"></b><small class="hud-s"></small></a>`;
  });
  return cells.length ? `<div class="hud-g">${cells.join('')}</div>` : `<a class="tile edit hud-vide" href="#/tuiles" aria-label="${t('Choisir les tuiles')}">${icon('plus')}</a>`;
}
function hudUpdate() {
  hudDraw = Date.now();
  document.querySelectorAll('#hud .hud-t').forEach(a => {
    const v = hudValue(a.dataset.k) || ['—', ''];
    a.querySelector('.hud-v').textContent = v[0];
    a.querySelector('.hud-s').textContent = v[1] || '';
    a.classList.toggle('warn', v[2] === 'warn');
  });
}
// Appelé par window.onSensors (app.js) à chaque mesure.
function hudSensors(s) {
  hudS = s;
  vitFix(s);
  vitDraw(s);
  if (hudVisible() && Date.now() - hudDraw > 400) hudUpdate();
}

// ----- Trois écrans : tableau de bord ↔ accueil ↔ favoris (2.0.43) -----
const hudVisible = () => document.body.classList.contains('home') && !$('#panes').hidden && hudPane() === 0;
const hudPane = () => { const p = $('#panes'); return p && p.clientWidth ? Math.max(0, Math.min(2, Math.round(p.scrollLeft / p.clientWidth))) : 1; };
function hudRender() {
  $('#hud').innerHTML = hudHtml();
  document.querySelectorAll('#hud .hud-t').forEach(a => a.addEventListener('contextmenu', e => { e.preventDefault(); location.hash = '#/tuiles'; }));
  hudUpdate();
  const p = $('#panes');
  p.scrollLeft = store.get('homePane', 1) * p.clientWidth;
  hudPaneChanged();
}
// Hauteur de l'accueil = celle de l'écran affiché (2.0.43) : sinon l'écran le plus long fait défiler les autres
// dans le vide, et la flèche « la suite est plus bas » reste affichée.
function paneFit() {
  const p = $('#panes'), c = p && p.children[hudPane()];
  if (!c) return;
  p.style.height = c.offsetHeight + 'px';
  if (typeof homeHint === 'function') homeHint();
}
function hudPaneChanged() {
  const i = hudPane();
  paneFit();
  document.querySelectorAll('#paneDots i').forEach((d, k) => d.classList.toggle('on', k === i));
  store.set('homePane', i);
  clearInterval(hudTimer);
  if (i === 0 && document.body.classList.contains('home')) {
    if (window.Offline) Offline.start();
    hudUpdate();
    hudTimer = setInterval(hudUpdate, 15000);
  } else if (!refreshFix && window.Offline) Offline.stop();
}
document.addEventListener('DOMContentLoaded', () => {
  const p = $('#panes');
  let t = null;
  p.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { if (store.get('homePane', 1) !== hudPane()) hudPaneChanged(); }, 120); }, { passive: true });
  const ro = new ResizeObserver(() => paneFit());
  [...p.children].forEach(c => ro.observe(c));
  document.querySelectorAll('#paneDots i').forEach((d, k) => d.addEventListener('click', () => p.scrollTo({ left: k * p.clientWidth, behavior: 'smooth' })));
  // Glissement hors des écrans eux-mêmes (recherche, points, vide sous un écran court) : change aussi d'écran (2.50).
  let sw = null;
  document.addEventListener('touchstart', e => {
    const t = e.touches[0];
    sw = e.touches.length === 1 && document.body.classList.contains('home') && !p.hidden
      && !e.target.closest('#panes, input, textarea, select, .bottomnav, .bar, .modal') ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!sw) return;
    const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y, dt = Date.now() - sw.t;
    sw = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < 1.5 * Math.abs(dy) || dt > 800) return;
    const i = Math.max(0, Math.min(2, hudPane() + (dx < 0 ? 1 : -1)));
    p.scrollTo({ left: i * p.clientWidth, behavior: 'smooth' });
  }, { passive: true });
  addEventListener('resize', () => { if (document.body.classList.contains('home')) p.scrollLeft = store.get('homePane', 1) * p.clientWidth; });
});
window.addEventListener('hashchange', () => clearInterval(hudTimer));

// ----- Choix et ordre des tuiles -----
function renderTuiles() {
  const conf = hudConf();
  renderPage(t('Tableau de bord'), `<div class="plist ordre">${conf.map(([k, on]) => {
    const x = hudTile(k);
    return ordreRow({ k, ic: x[1], label: t(x[2]), on });
  }).join('')}</div>`);
  const box = $('#content .ordre');
  const save = () => store.set('hud', [...box.querySelectorAll('.ordre-r')].map(r => [r.dataset.k, r.querySelector('.sw').classList.contains('on')]));
  box.querySelectorAll('.sw').forEach(b => b.onclick = () => { switchSet(b, !b.classList.contains('on')); save(); });
  ordreWire(box, save);
}

// ----- Lignes à ordonner : Tableau de bord et accès directs (2.59) -----
// Poignée à glisser, icône, libellé, interrupteur. Un appui sur la poignée propose Monter et Descendre (TalkBack) ;
// au clavier, les flèches haut et bas déplacent la ligne.
const ordreRow = ({ k, ic, label, on, grip = true, disabled = false }) => `<div class="prow ordre-r${disabled ? ' plein' : ''}" data-k="${uiEsc(k)}">
  ${grip ? `<button class="grip" aria-label="${uiEsc(t('Déplacer {nom}', { nom: label }))}">${icon('grip')}</button>` : ''}${pic(ic)}<span>${uiEsc(label)}</span>
  <button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${!!on}" aria-label="${uiEsc(label)}"${disabled ? ' disabled' : ''}><i aria-hidden="true"></i></button></div>`;
function ordreWire(box, save) {
  const rows = () => [...box.querySelectorAll('.ordre-r')];
  const pas = (row, n) => {
    const l = rows(), i = l.indexOf(row), j = i + n;
    if (j < 0 || j >= l.length) return;
    if (n < 0) box.insertBefore(row, l[j]); else l[j].after(row);
    save();
    row.querySelector('.grip').focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest' });
    announce(t('Position {rang} sur {total}', { rang: j + 1, total: l.length }));
  };
  const choix = row => {
    const l = rows(), i = l.indexOf(row), box = document.createElement('div');
    box.className = 'modal sheet';
    box.innerHTML = `<div class="modal-card"><h2>${uiEsc(row.querySelector('.pic + span').textContent)}</h2><div class="plist">
      ${i ? listRow({ title: t('Monter'), data: { pas: -1 }, ic: 'up', chev: false }) : ''}${i < l.length - 1 ? listRow({ title: t('Descendre'), data: { pas: 1 }, ic: 'down', chev: false }) : ''}</div>
      <div class="actions">${btn(t('Fermer'), { data: { no: 1 } })}</div></div>`;
    openDialog(box);
    box.querySelector('[data-no]').onclick = () => box.remove();
    box.querySelectorAll('[data-pas]').forEach(b => b.onclick = () => { box.remove(); pas(row, +b.dataset.pas); });
    box.addEventListener('click', e => { if (e.target === box) box.remove(); });
  };
  // Glisser la poignée pour déplacer une ligne. Le suivi se fait sur toute la page (2.50) : déplacer la ligne dans le DOM
  // faisait perdre la capture du doigt à la poignée, et le glissement s'arrêtait après un seul cran.
  box.querySelectorAll('.grip').forEach(g => {
    const row = g.closest('.ordre-r');
    let glisse = false;
    g.addEventListener('click', () => { if (glisse) glisse = false; else choix(row); });
    g.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      pas(row, e.key === 'ArrowUp' ? -1 : 1);
    });
    g.addEventListener('pointerdown', e => {
      e.preventDefault();
      const id = e.pointerId, y0 = e.clientY;
      glisse = false;
      const move = ev => {
        if (ev.pointerId !== id) return;
        ev.preventDefault();
        // Un doigt qui tremble sur la poignée reste un appui.
        if (!glisse && Math.abs(ev.clientY - y0) < 6) return;
        glisse = true;
        row.classList.add('drag');
        const autres = rows().filter(r => r !== row);
        const after = autres.find(r => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
        if (after) { if (row.nextElementSibling !== after) box.insertBefore(row, after); } else if (box.lastElementChild !== row) box.append(row);
        // Près du haut ou du bas de l'écran, la page défile pour atteindre les lignes cachées.
        if (ev.clientY < 90) scrollBy(0, -12); else if (ev.clientY > innerHeight - 110) scrollBy(0, 12);
      };
      const up = ev => {
        if (ev.pointerId !== id) return;
        row.classList.remove('drag');
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', up);
        if (!glisse) return;
        save();
        // Le clic qui suit parfois le glissement est ignoré, pas l'appui d'après.
        setTimeout(() => { glisse = false; }, 80);
      };
      document.addEventListener('pointermove', move, { passive: false });
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', up);
    });
  });
}
function hudReset() {
  store.set('hud', null);
  renderTuiles();
}

// ----- Vitesse -----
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
