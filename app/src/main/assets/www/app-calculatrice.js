// ----- Calculatrice -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Analyse de l'expression sans eval : + − × ÷, parenthèses, pourcentage, virgule décimale.
function calcEval(src) {
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '.').replace(/\s/g, '');
  let i = 0;
  const peek = () => s[i];
  const expr = () => { let v = term(); while (peek() === '+' || peek() === '-') { const o = s[i++]; const r = term(); v = o === '+' ? v + r : v - r; } return v; };
  const term = () => { let v = factor(); while (peek() === '*' || peek() === '/') { const o = s[i++]; const r = factor(); v = o === '*' ? v * r : v / r; } return v; };
  const factor = () => {
    if (peek() === '-') { i++; return -factor(); }
    if (peek() === '+') { i++; return factor(); }
    let v;
    if (peek() === '(') { i++; v = expr(); if (peek() === ')') i++; }
    else { const m = s.slice(i).match(/^\d*\.?\d+(?:e[+-]?\d+)?|^\d+\./); if (!m) throw new Error('syntaxe'); i += m[0].length; v = parseFloat(m[0]); }
    while (peek() === '%') { i++; v /= 100; }
    return v;
  };
  const v = expr();
  if (i < s.length || !isFinite(v)) throw new Error('syntaxe');
  return v;
}
let calcExpr = '', calcPrev = '';
function renderCalc() {
  const keys = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '%', '0', DECIMALE, '⌫'];
  renderPage(t('Calculatrice'), `<div class="tool calc">
    <div class="cscreen"><span id="cprev">${escapeHtml(calcPrev)}</span><b id="cexpr">${escapeHtml(calcExpr) || '0'}</b></div>
    <div class="ckeys">${keys.map(k => `<button class="ckey${/[÷×−+]/.test(k) ? ' op' : ''}" data-k="${k}">${k}</button>`).join('')}
      <button class="ckey eq" data-k="=">=</button></div></div>`);
  const show = () => { $('#cexpr').textContent = calcExpr || '0'; $('#cprev').textContent = calcPrev; };
  document.querySelectorAll('.ckey').forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (k === 'C') { calcExpr = ''; calcPrev = ''; }
    else if (k === '⌫') calcExpr = calcExpr.slice(0, -1);
    else if (k === '=') {
      try {
        const v = calcEval(calcExpr);
        calcPrev = calcExpr + ' =';
        calcExpr = String(+v.toPrecision(12)).replace('.', DECIMALE);
      } catch { calcPrev = t('Erreur'); }
    } else calcExpr += k;
    show();
  });
}
window.renderCalc = renderCalc; // page ouverte par app.js (TOOLS)
