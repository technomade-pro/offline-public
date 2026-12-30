// ----- Podomètre -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Sessions : cumul de pas tenu par StepLog.java (il survit au redémarrage du téléphone) ; le cumul au départ
// est gardé, la différence s'affiche. Historique par jour : relevé du compteur toutes les heures (StepLog.java).
const pedoDist = (n, len) => { const m = n * len / 100; return m >= 1000 ? `${num(m / 1000, 2)} km` : `${Math.round(m)} m`; };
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
window.renderPedometer = renderPedometer; // page ouverte par app.js (TOOLS)
