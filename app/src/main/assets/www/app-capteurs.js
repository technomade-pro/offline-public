// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// ----- Capteurs : sonomètre, luxmètre, veille sonore (Mesures.java) -----
// Niveaux sonores : repères d'usage courant ; durée sans protection d'après le Code du travail (85 dB(A) sur 8 heures)
// et la règle des 3 dB (3 dB de plus : durée divisée par deux). Valeurs indicatives : le micro n'est pas étalonné.
const SOUND_LEVELS = [[30, t('Très calme')], [50, t('Calme')], [65, t('Conversation')], [80, t('Bruyant')], [85, t('Fatigant')], [100, t('Dangereux pour l\x27audition')], [120, t('Très dangereux')], [999, t('Seuil de douleur')]];
const soundLabel = db => SOUND_LEVELS.find(([m]) => db < m)[1];
function soundSafe(db) {
  if (db < 80) return t('Sans limite');
  if (db < 85) return t('Plus de 8 h');
  const min = 480 / Math.pow(2, (db - 85) / 3);
  return min >= 60 ? `${num(min / 60, min >= 120 ? 0 : 1)} h` : min >= 1 ? `${Math.round(min)} min` : t('Moins d\x27une minute');
}
// Démarre la mesure du son ; demande l'autorisation du micro s'il le faut, puis relance la page.
function soundStart(again) {
  const dire = txt => { const e = $('#sstate'); if (e) { e.textContent = txt; e.hidden = false; } };
  if (!window.Mesures) { dire(t('Micro indisponible')); return false; }
  const r = Mesures.sound(true);
  if (r === 'ask') window.onMicPermission = ok => { if (ok) again(); else dire(t('Micro non autorisé')); };
  return r === 'ok';
}
// Sonomètre et veille sonore (même page, même micro). Veille : alarme (vibration et bip) quand le bruit dépasse le seuil.
function renderSound() {
  let thr = store.get('watchThr', 60), watchOn = false, log = [];
  renderPage(t('Sonomètre'), `<div class="tool son">
    <div class="ucard son-m">${uiRing({ r: 86, w: 28, value: '—', sub: 'dB' })}</div>
    <div class="ustats n3">${uiStat(t('Max'), '—', { id: 'smax' })}${uiStat(t('Moyenne'), '—', { id: 'savg' })}${uiStat(t('Seuil'), '85 dB', { note: t('protection') })}</div>
    <div class="actions"><button class="btn solid" id="spause"></button><button class="btn" id="sreset">${icon('sync')}${t('Remettre à zéro')}</button></div>
    <h2 class="wx-h">${t('Exposition et veille')}</h2>
    <div class="plist"><div class="prow">${pic('speed')}<span>${t('Durée sans protection')}<small>${t('Au niveau moyen mesuré')}</small></span><b class="rv" id="ssafe">—</b></div>
      ${switchRow({ title: t('Veille sonore'), sub: t('Alarme au-dessus du seuil'), ic: 'bell', id: 'wgo' })}
      <div class="son-thr" role="group" aria-label="${t('Seuil de la veille')}">${[50, 60, 70, 80].map(v => chip(`${v} dB`, { on: v === thr, data: { thr: v } })).join('')}</div></div>
    <div class="plist" id="wlog" hidden></div>
    <p class="attrib">${t('Mesure indicative')}</p></div>`);
  const ring = $('.son .uring'), arc = ring.querySelector('.v'), tour = 2 * Math.PI * 86;
  ring.querySelector('b').id = 'sdb';
  ring.querySelector('div').insertAdjacentHTML('beforeend', '<i class="son-n" id="sstate" hidden></i>');
  const etat = txt => { $('#sstate').textContent = txt; $('#sstate').hidden = !txt; };
  let max = 0, sum = 0, n = 0, sm = null, over = 0, quiet = 0, pause = false;
  // La pause coupe le micro : impossible pendant la veille, qui sinon s'arrêterait sans prévenir.
  const boutonPause = () => {
    $('#spause').innerHTML = `${icon(pause ? 'play' : 'pause')}${pause ? t('Reprendre') : t('Pause')}`;
    $('#spause').disabled = watchOn;
  };
  const reprendre = () => { pause = false; boutonPause(); return soundStart(renderSound); };
  boutonPause();
  $('#spause').onclick = () => {
    if (watchOn) return;
    if (pause) { reprendre(); return; }
    pause = true;
    if (window.Mesures) Mesures.sound(false);
    boutonPause();
  };
  // Remise à zéro visible tout de suite (avant, l'écran gardait les anciennes valeurs jusqu'à la mesure suivante).
  $('#sreset').onclick = () => {
    max = 0; sum = 0; n = 0;
    ['#smax', '#savg', '#ssafe'].forEach(s => { $(s).textContent = '—'; });
    announce(t('Remis à zéro'));
  };
  document.querySelectorAll('[data-thr]').forEach(b => b.onclick = () => {
    thr = +b.dataset.thr; store.set('watchThr', thr);
    document.querySelectorAll('[data-thr]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
  });
  // L'écran reste allumé pendant la veille : elle s'arrête en quittant la page.
  $('#wgo').onclick = () => {
    if (!watchOn && pause && !reprendre()) return;
    watchOn = !watchOn; over = 0;
    switchSet($('#wgo'), watchOn);
    boutonPause();
    if (window.Device) Device.keepAwake(watchOn);
  };
  window.onSound = db => {
    if (!$('#sdb') || pause) return;
    if (db == null) { etat(t('Micro indisponible')); return; }
    sm = sm == null ? db : sm * 0.6 + db * 0.4;
    max = Math.max(max, db); sum += Math.pow(10, db / 10); n++;
    const avg = 10 * Math.log10(sum / n);
    $('#sdb').textContent = Math.round(sm);
    etat(soundLabel(sm));
    arc.style.opacity = sm > 0 ? 1 : 0;
    arc.setAttribute('stroke-dasharray', `${Math.max(0, Math.min(1, sm / 100)) * tour} ${tour}`);
    ring.classList.toggle('fort', sm >= 85);
    $('#smax').textContent = `${Math.round(max)} dB`;
    $('#savg').textContent = `${Math.round(avg)} dB`;
    $('#ssafe').textContent = soundSafe(avg);
    if (!watchOn || Date.now() < quiet) return;
    // Deux mesures de suite au-dessus du seuil (0,4 seconde), puis 5 secondes sans nouvelle alarme.
    over = db >= thr ? over + 1 : 0;
    if (over < 2) return;
    over = 0; quiet = Date.now() + 5000;
    log = [[Date.now(), db], ...log].slice(0, 20);
    Mesures.alarm();
    $('#wlog').hidden = false;
    $('#wlog').innerHTML = log.map(([at, d]) => `<div class="prow"><span>${fmtTime(new Date(at))}</span><small>${Math.round(d)} dB</small></div>`).join('');
  };
  soundStart(renderSound);
}
const LUX_LEVELS = [[1, t('Nuit')], [50, t('Pénombre')], [500, t('Intérieur éclairé')], [2000, t('Très éclairé, ou ciel très sombre')], [20000, t('Jour, ciel couvert')], [50000, t('Plein jour')], [1e9, t('Plein soleil')]];
const fmtLux = v => v >= 10000 ? `${Math.round(v / 1000)}${LANGUE === 'en' ? ',' : ' '}000` : `${Math.round(v)}`;
function renderLux() {
  renderPage(t('Luxmètre'), `<div class="tool">${meter('luxm', 'lux', 'lux', 'lstate')}
    <div class="ustats">${uiStat(t('Maximum'), '—', { id: 'lmax' })}${uiStat(t('Par rapport au maximum'), '—', { id: 'lpct' })}</div>
    <div class="actions"><button class="btn" id="lreset">${icon('sync')}${t('Remettre à zéro')}</button></div></div>`);
  let max = 0, last = null;
  // Le capteur ne donne une valeur que quand la lumière change : la remise à zéro repart de la dernière valeur lue
  // et met l'écran à jour tout de suite.
  $('#lreset').onclick = () => { max = 0; if (last != null) window.onLux(last); else { $('#lmax').textContent = '—'; $('#lpct').textContent = '—'; } announce(t('Remis à zéro')); };
  window.onLux = v => {
    if (!$('#lux')) return;
    last = v;
    max = Math.max(max, v);
    $('#lux').textContent = fmtLux(v);
    meterSet('luxm', Math.log10(v + 1) / 5);
    $('#lstate').textContent = LUX_LEVELS.find(([m]) => v < m)[1];
    $('#lmax').textContent = `${fmtLux(max)} lux`;
    $('#lpct').textContent = max ? t('{n} %', { n: Math.round(v / max * 100) }) : '—';
  };
  if (!window.Mesures || !Mesures.light(true)) $('#lstate').textContent = t('Capteur de luminosité indisponible');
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
  onFixSet(s => {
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
  });
  if (window.Offline) Offline.startMotion();
}
window.renderSound = renderSound; // pages ouvertes par app.js (TOOLS)
window.renderLux = renderLux;
window.renderLevel = renderLevel;
