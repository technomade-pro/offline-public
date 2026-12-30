// Module (type="module" dans index.html) : ses noms sont privés, ceux des autres fichiers restent lisibles. Il ne montre
// que ce qui est posé sur window à la fin. Ni import ni export : voir index.html (ancienne adresse).

// ----- Conversion -----
// Facteurs vers l'unité de base de chaque grandeur (définitions exactes : yard et livre internationaux, mille marin).
const UNITS = {
  Longueur: [['mm', 0.001], ['cm', 0.01], ['m', 1], ['km', 1000], ['pouce', 0.0254], ['pied', 0.3048],
    ['yard', 0.9144], ['mile', 1609.344], ['mille marin', 1852]],
  Masse: [['g', 0.001], ['kg', 1], ['tonne', 1000], ['once', 0.028349523125], ['livre', 0.45359237]],
  Volume: [['mL', 0.001], ['cL', 0.01], ['L', 1], ['m³', 1000], ['once liquide US', 0.0295735295625],
    ['pinte US', 0.473176473], ['gallon US', 3.785411784], ['gallon UK', 4.54609]],
  Température: [['°C'], ['°F'], ['K']],
  Vitesse: [['km/h', 1 / 3.6], ['m/s', 1], ['mph', 0.44704], ['nœud', 1852 / 3600]],
  Surface: [['m²', 1], ['are', 100], ['hectare', 1e4], ['km²', 1e6], ['pied²', 0.09290304], ['acre', 4046.8564224]],
  Pression: [['hPa', 100], ['kPa', 1000], ['bar', 1e5], ['atm', 101325], ['psi', 6894.757293168], ['mmHg', 133.322387415]],
  Monnaie: null,
};
// Noms affichés ; les clés de UNITS, enregistrées, restent en français.
const UNIT_NOMS = Object.fromEntries(['pouce', 'pied', 'mille marin', 'once', 'livre', 'once liquide US', 'pinte US', 'gallon US', 'gallon UK', 'nœud', 'pied²'].map(n => [n, t(n)]));
const toK = { '°C': v => v + 273.15, '°F': v => (v - 32) * 5 / 9 + 273.15, K: v => v };
const fromK = { '°C': v => v - 273.15, '°F': v => (v - 273.15) * 9 / 5 + 32, K: v => v };
const CUR_NAMES = { EUR: 'euro', USD: t('dollar US'), GBP: t('livre sterling'), CHF: t('franc suisse'), JPY: 'yen', CAD: t('dollar canadien'),
  AUD: t('dollar australien'), CNY: 'yuan', SEK: t('couronne suédoise'), NOK: t('couronne norvégienne'), DKK: t('couronne danoise'),
  PLN: 'zloty', CZK: t('couronne tchèque'), HUF: 'forint', RON: 'leu', TRY: t('livre turque'), MAD: 'dirham' };
let convKind = 'Longueur', ratesBusy = false;
function currencyUnits() {
  const raw = window.Rates ? Rates.load() : '';
  if (!raw) return null;
  const r = JSON.parse(raw);
  return { date: r.date, list: [['EUR', 1], ...Object.entries(r.rates).map(([c, v]) => [c, 1 / v])] };
}
function renderConvert() {
  const prev = store.get('conv', {});
  let units = UNITS[convKind], cur = null;
  if (convKind === 'Monnaie') { cur = currencyUnits(); units = cur ? cur.list : []; }
  const names = units.map(u => u[0]);
  const st = prev[convKind] || { from: names[0], to: names[1] || names[0], v: '1' };
  if (!names.includes(st.from)) st.from = names[0];
  if (!names.includes(st.to)) st.to = names[1] || names[0];
  const label = n => convKind === 'Monnaie' && CUR_NAMES[n] ? `${n} · ${CUR_NAMES[n]}` : UNIT_NOMS[n] || n;
  const sel = (id, v) => `<select id="${id}" aria-label="${id === 'cfrom' ? t('Unité de départ') : t('Unité d’arrivée')}">${names.map(n => `<option value="${n}"${n === v ? ' selected' : ''}>${label(n)}</option>`).join('')}</select>`;
  renderPage(t('Conversion'), `<div class="notes">
    <div class="chips note-cats">${Object.keys(UNITS).map(k => `<button class="chip${k === convKind ? ' on' : ''}" data-k="${k}">${t(k)}</button>`).join('')}</div>
    ${units.length ? `<div class="conv">
      <div class="conv-row">${sel('cfrom', st.from)}<input id="cv" inputmode="decimal" value="${escapeHtml(st.v)}" aria-label="${t('Valeur à convertir')}"></div>
      <button class="mv swap" id="cswap" aria-label="${t('Inverser')}">${icon('swap')}</button>
      <div class="conv-row arr">${sel('cto', st.to)}<output id="cres">—</output></div></div>` : ''}
    ${convKind === 'Monnaie' ? `${cur ? `<p class="attrib">${t('Taux de la Banque centrale européenne du {date}', { date: fromYmd(cur.date).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>` : ''}
      <div class="actions"><button class="btn${cur ? '' : ' solid'}" id="rget"${ratesBusy ? ' disabled' : ''}>${ratesBusy ? t('Téléchargement…') : cur ? t('Actualiser les taux') : t('Télécharger les taux')}</button></div>
      <p class="wx-err" id="rerr" hidden>${t('Pas de connexion')}</p>` : ''}
  </div>`);
  document.querySelectorAll('.note-cats .chip').forEach(b => b.onclick = () => { convKind = b.dataset.k; renderConvert(); });
  const rget = $('#rget');
  if (rget) rget.onclick = () => { if (!window.Rates) return; ratesBusy = true; renderConvert(); Rates.refresh(); };
  if (!units.length) return;
  const factor = n => units.find(u => u[0] === n)[1];
  const calc = () => {
    const v = parseFloat($('#cv').value.replace(',', '.').replace(/\s/g, ''));
    const from = $('#cfrom').value, to = $('#cto').value;
    store.set('conv', { ...store.get('conv', {}), [convKind]: { from, to, v: $('#cv').value } });
    if (isNaN(v)) { $('#cres').textContent = '—'; return; }
    const r = convKind === 'Température' ? fromK[to](toK[from](v)) : v * factor(from) / factor(to);
    const digits = convKind === 'Monnaie' ? 2 : Math.abs(r) >= 100 ? 2 : Math.abs(r) >= 1 ? 4 : 6;
    $('#cres').textContent = r.toLocaleString(LOCALE, { maximumFractionDigits: digits });
  };
  ['#cv', '#cfrom', '#cto'].forEach(s => $(s).addEventListener(s === '#cv' ? 'input' : 'change', calc));
  $('#cswap').onclick = () => { const a = $('#cfrom').value; $('#cfrom').value = $('#cto').value; $('#cto').value = a; calc(); };
  calc();
}
function onRates(r) {
  ratesBusy = false;
  refreshMark('taux', !r.error, r.error ? t('Pas de connexion') : t('À jour (taux du {date})', { date: r.date ? fromYmd(r.date).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' }) : t('jour') }));
  if (location.hash.startsWith('#/conversion')) renderConvert();
  if (r.error && $('#rerr')) $('#rerr').hidden = false;
}

// ----- Morse -----
// Code morse international (UIT-R M.1677-1). Durées : point 1, trait 3, entre signes 1, entre lettres 3, entre mots 7.
const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
  N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', 0: '-----',
  'É': '..-..', '.': '.-.-.-', ',': '--..--', '?': '..--..', '/': '-..-.', '@': '.--.-.',
};
const FROM_MORSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
const showMorse = c => c.replace(/\./g, '•').replace(/-/g, '—').split('').join(' ');
const textToMorse = txt => txt.toUpperCase().replace(/[ÀÂÄ]/g, 'A').replace(/[ÈÊË]/g, 'E').replace(/[ÎÏ]/g, 'I').replace(/[ÔÖ]/g, 'O').replace(/[ÙÛÜ]/g, 'U').replace(/Ç/g, 'C')
  .split(/\s+/).filter(Boolean).map(w => [...w].map(ch => MORSE[ch]).filter(Boolean).join(' ')).filter(Boolean).join(' / ');
const morseToText = m => m.trim().split(/\s*\/\s*|\s{3,}/).map(w => w.split(/\s+/).map(c => FROM_MORSE[c.replace(/•/g, '.').replace(/[—–]/g, '-')] || '?').join('')).join(' ');
// Séquence allumé/éteint pour playPattern, à partir d'un texte en morse (« / » sépare les mots).
function morseSeq(code, unit) {
  const seq = [];
  const words = code.split(' / ');
  words.forEach((w, wi) => w.split(' ').forEach((l, li, letters) => [...l].forEach((s, si) => {
    seq.push(s === '.' ? unit : unit * 3);
    const lastSign = si === l.length - 1, lastLetter = li === letters.length - 1;
    seq.push(!lastSign ? unit : !lastLetter ? unit * 3 : unit * 7);
  })));
  return seq;
}
// Joue une fois (pas en boucle) une séquence, puis appelle done.
function playOnce(seq, set, done) {
  stopPattern();
  let i = 0;
  signalStep = set;
  const step = () => {
    if (i >= seq.length) { set(false); signalStep = null; signalTimer = null; if (done) done(); return; }
    set(i % 2 === 0);
    signalTimer = setTimeout(step, seq[i]);
    i++;
  };
  step();
}
let morseMode = 'table', morseQuiz = null, morseScore = [0, 0];
function renderMorse() {
  const modes = [['table', t('Tableau')], ['translate', t('Traduire')], ['quiz', t('S\'entraîner')]];
  let body = '';
  if (morseMode === 'table') {
    body = `<div class="mtable">${Object.entries(MORSE).map(([k, v]) => `<button class="mcell" data-c="${v}"><b>${k}</b><span>${showMorse(v)}</span></button>`).join('')}</div>`;
  } else if (morseMode === 'translate') {
    body = `<textarea id="min" class="field-area" rows="3" placeholder="${t('Texte ou morse (. - /)')}">${escapeHtml(store.get('morseText', 'SOS'))}</textarea>
      <div class="mout" id="mout"></div>
      <div class="actions"><button class="btn solid" id="msound">${t('Son')}</button><button class="btn" id="mlight">${t('Lumière')}</button><button class="btn" id="mstop">${t('Arrêter')}</button></div>`;
  } else {
    body = `<div class="quiz"><p class="hsub">${morseScore[0]} / ${morseScore[1]}</p>
      <button class="btn solid wide" id="mplay">${icon('voix')}${t('Écouter')}</button>
      <div class="qopts" id="mopts"></div><p class="qres" id="mres"></p>
      <button class="btn wide" id="mnext">${t('Suivant')}</button></div>`;
  }
  renderPage(t('Morse'), `<div class="notes">${uiSeg(t('Morse'), modes, morseMode, 'm')}${body}</div>`);
  const stop = () => { stopPattern(); toneOn(false); if (window.Device) Device.keepAwake(false); };
  document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { stop(); morseMode = b.dataset.m; renderMorse(); });
  if (morseMode === 'table') {
    document.querySelectorAll('.mcell').forEach(b => b.onclick = () => playOnce(morseSeq(b.dataset.c, 90), toneOn));
  } else if (morseMode === 'translate') {
    const upd = () => {
      const v = $('#min').value;
      store.set('morseText', v);
      const isMorse = /^[\s.\-•—–/]+$/.test(v) && /[.\-•—–]/.test(v);
      $('#mout').textContent = isMorse ? morseToText(v) : textToMorse(v).split(' / ').map(w => w.split(' ').map(showMorse).join('   ')).join('   /   ');
    };
    $('#min').addEventListener('input', upd);
    upd();
    const code = () => { const v = $('#min').value; return /^[\s.\-•—–/]+$/.test(v) ? v.replace(/•/g, '.').replace(/[—–]/g, '-').trim() : textToMorse(v); };
    $('#msound').onclick = () => playOnce(morseSeq(code(), 90), toneOn);
    $('#mlight').onclick = () => {
      if (window.Device) Device.keepAwake(true);
      playOnce(morseSeq(code(), 250), on => window.Device && Device.torch(on), () => window.Device && Device.keepAwake(false));
    };
    $('#mstop').onclick = stop;
  } else {
    const letters = Object.keys(MORSE).filter(k => /[A-Z]/.test(k));
    const pickQ = () => {
      const a = letters[Math.floor(Math.random() * letters.length)];
      const opts = new Set([a]);
      while (opts.size < 4) opts.add(letters[Math.floor(Math.random() * letters.length)]);
      morseQuiz = { a, opts: [...opts].sort(() => Math.random() - 0.5) };
    };
    if (!morseQuiz) pickQ();
    const play = () => playOnce(morseSeq(MORSE[morseQuiz.a], 90), toneOn);
    $('#mopts').innerHTML = morseQuiz.opts.map(o => `<button class="mode" data-o="${o}">${o}</button>`).join('');
    $('#mplay').onclick = play;
    document.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
      if (morseQuiz.done) return;
      morseQuiz.done = true;
      const ok = b.dataset.o === morseQuiz.a;
      morseScore = [morseScore[0] + (ok ? 1 : 0), morseScore[1] + 1];
      b.classList.add(ok ? 'on' : 'bad');
      document.querySelector(`[data-o="${morseQuiz.a}"]`).classList.add('on');
      $('#mres').textContent = `${morseQuiz.a} = ${showMorse(MORSE[morseQuiz.a])}`;
      $('.quiz .hsub').textContent = `${morseScore[0]} / ${morseScore[1]}`;
    });
    $('#mnext').onclick = () => { pickQ(); renderMorse(); play(); };
  }
}

// ----- Langue des signes française : alphabet (dactylologie) -----
// Photos de Clairette, Wikimedia Commons, CC BY-SA (sources/Outils.md).
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
let lsfMode = 'abc', lsfQuiz = null, lsfScore = [0, 0];
function renderLsf() {
  const modes = [['abc', t('Alphabet§signes')], ['spell', t('Épeler')], ['quiz', t('S\'entraîner')]];
  const img = l => `<img src="img/lsf/${l}.jpg" alt="${l}">`;
  let body = '';
  if (lsfMode === 'abc') body = `<div class="lsf-grid">${ABC.map(l => `<figure>${img(l)}<figcaption>${l}</figcaption></figure>`).join('')}</div>`;
  else if (lsfMode === 'spell') body = `<input id="lin" class="field-area" placeholder="${t('Mot à épeler')}" value="${escapeHtml(store.get('lsfText', ''))}"><div class="lsf-grid" id="lout"></div>`;
  else body = `<div class="quiz"><p class="hsub">${lsfScore[0]} / ${lsfScore[1]}</p><div class="lsf-q" id="lsfq"></div>
    <div class="qopts" id="lopts"></div><button class="btn" id="lnext">${t('Suivant')}</button></div>`;
  renderPage(t('Langue des signes'), `<div class="notes lsf">${uiSeg(t('Langue des signes'), modes, lsfMode, 'm')}${body}
    <p class="attrib">${t('Photos : Clairette, Wikimedia Commons, CC BY-SA')}</p></div>`);
  document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { lsfMode = b.dataset.m; renderLsf(); });
  if (lsfMode === 'spell') {
    const upd = () => {
      const v = $('#lin').value;
      store.set('lsfText', v);
      const ls = [...v.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '')].filter(c => ABC.includes(c));
      $('#lout').innerHTML = ls.map(l => `<figure>${img(l)}<figcaption>${l}</figcaption></figure>`).join('');
    };
    $('#lin').addEventListener('input', upd);
    upd();
  } else if (lsfMode === 'quiz') {
    const pickQ = () => {
      const a = ABC[Math.floor(Math.random() * 26)];
      const opts = new Set([a]);
      while (opts.size < 4) opts.add(ABC[Math.floor(Math.random() * 26)]);
      lsfQuiz = { a, opts: [...opts].sort(() => Math.random() - 0.5) };
    };
    if (!lsfQuiz) pickQ();
    $('#lsfq').innerHTML = img(lsfQuiz.a);
    $('#lopts').innerHTML = lsfQuiz.opts.map(o => `<button class="mode" data-o="${o}">${o}</button>`).join('');
    document.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
      if (lsfQuiz.done) return;
      lsfQuiz.done = true;
      const ok = b.dataset.o === lsfQuiz.a;
      lsfScore = [lsfScore[0] + (ok ? 1 : 0), lsfScore[1] + 1];
      b.classList.add(ok ? 'on' : 'bad');
      document.querySelector(`[data-o="${lsfQuiz.a}"]`).classList.add('on');
      $('.quiz .hsub').textContent = `${lsfScore[0]} / ${lsfScore[1]}`;
    });
    $('#lnext').onclick = () => { pickQ(); renderLsf(); };
  }
}

// ----- Visible des autres fichiers -----
window.renderConvert = renderConvert; // pages ouvertes par app.js (TOOLS)
window.renderMorse = renderMorse;
window.renderLsf = renderLsf;
window.onRates = onRates; // appelée par Android (Rates.java)
