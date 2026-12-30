// ----- Page Traduction et texte lu sur une photo -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// trad.js garde les moteurs et la langue d'arrivée (tradVers), dont se servent la recherche, le dictionnaire, les alertes et le stock.
let tradDe = 'fr', tradTexte = '', tradImage = null;
// Tri des mots selon la confiance de Tesseract : le fond, les plis ou un objet devant le texte donnent des caractères
// au hasard, peu sûrs. Gardés : mots sûrs (60 %) avec une lettre ou un chiffre, ponctuation très sûre (85 %), mots
// moyens (40 %) d'au moins 4 lettres ou chiffres ; puis les lignes d'au moins 3 lettres ou chiffres.
const ocrAlnum = s => (s.match(/[\p{L}\p{N}]/gu) || []).length;
function ocrTrie(d) {
  const lignes = (d.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines)).map(l => l.words.filter(w => {
    const n = ocrAlnum(w.text), c = w.confidence;
    return n ? c >= 60 || (c >= 40 && n >= 4 && n / w.text.length >= 0.7) : c >= 85;
  }).map(w => w.text).join(' ')).filter(l => ocrAlnum(l) >= 3);
  return lignes.length ? lignes.join('\n') : d.text.trim();
}
async function ocrImage(octets, lang) {
  const w = await ocrCharge(lang);
  const { data } = await w.recognize(octets);
  return ocrTrie(data);
}
// Réponse de l'appareil photo ou de la galerie : l'image (JPEG en base64) se lit avec OCR.image().
async function tradPhoto(ok) {
  if (!ok || !window.OCR || !location.hash.startsWith('#/traduction')) return;
  const b64 = OCR.image();
  if (!b64) return;
  const octets = tradOctets(b64);
  if (tradImage) URL.revokeObjectURL(tradImage);
  tradImage = URL.createObjectURL(new Blob([octets], { type: 'image/jpeg' }));
  tradTexte = '';
  renderTraduction();
  const q = $('#trq'), out = $('#trout');
  if (!q) return;
  q.disabled = true;
  out.textContent = t('Lecture du texte…');
  try {
    tradTexte = q.value = await ocrImage(octets, tradDe);
    out.textContent = tradTexte ? '' : t('Aucun texte trouvé');
  } catch (err) {
    out.textContent = t('Échec de la lecture : {erreur}', { erreur: err && err.message || err });
  }
  q.disabled = false;
}

function renderTraduction() {
  const etapes = tradEtapes(tradDe, tradVers);
  const e = typeof carteEtat === 'function' ? carteEtat() : { fichiers: {}, encours: {} };
  const tailles = store.get('carteVerif', {}).tailles || {};
  const manque = ['moteur-trad', ...etapes.map(([x, y]) => tradNom(x, y))].filter(n => !(n in e.fichiers));
  const nomL = c => TRAD_LANGUES.find(l => l[0] === c)[1];
  const choix = (id, v, autre) => `<select id="${id}" aria-label="${id === 'trde' ? t('Langue du texte') : t('Traduire en')}">${TRAD_LANGUES.filter(([c]) => c !== autre).map(([c, l]) => `<option value="${c}"${c === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const ligne = n => {
    const [x, y] = [n.slice(5, 7), n.slice(7, 9)], run = e.encours[n];
    return `<div class="crow"><span>${n === 'moteur-trad' ? t('Moteur de traduction') : `${nomL(x)} → ${nomL(y)}`}</span>${run ? `<small class="run" id="trp-${n}">${t('{n} %', { n: run[1] ? Math.floor(run[0] / run[1] * 100) : 0 })}</small>` : `<small>${carteOctets(tailles[n] || (n === 'moteur-trad' ? 1.9e6 : 25e6))}</small>${btn(t('Télécharger'), { kind: 'solid', data: { trdl: n } })}`}</div>`;
  };
  renderPage(t('Traduction'), `<div class="notes trad">
    <div class="trad-l">${choix('trde', tradDe, tradVers)}<button class="icon" id="trsw" aria-label="${t('Inverser les langues')}">${icon('swap')}</button>${choix('trvers', tradVers, tradDe)}</div>
    <div class="trad-c">${tradImage ? `<img class="trad-img" src="${tradImage}" alt="">` : ''}
    <textarea id="trq" rows="5" placeholder="${t('Texte à traduire')}" aria-label="${t('Texte à traduire')}">${escapeHtml(tradTexte)}</textarea>
    <div class="trad-ocr"><button class="btn" id="trcam">${icon('camera')} ${t('Photo')}</button><button class="btn" id="trgal">${icon('image')} ${t('Galerie')}</button><button class="btn" id="trmot" hidden>${icon('book')}<span></span></button></div></div>
    ${tradVieux ? `<div class="cacc trad-vieux"><p>${tradVieuxTexte()}</p></div>` : manque.length ? `<div class="cacc trad-dl">${manque.map(ligne).join('')}</div>` : `<button class="btn solid wide" id="trgo">${t('Traduire')}</button>`}
    <div id="trout" class="trad-out" aria-live="polite"></div>
    <p class="attrib">${t('Moteur de traduction de Firefox · Mozilla')}</p></div>`);
  const maj = () => { tradTexte = $('#trq') ? $('#trq').value : tradTexte; renderTraduction(); };
  $('#trde').onchange = () => { tradDe = $('#trde').value; maj(); };
  $('#trvers').onchange = () => { tradVers = $('#trvers').value; maj(); };
  $('#trsw').onclick = () => { [tradDe, tradVers] = [tradVers, tradDe]; maj(); };
  window.onTrad = (n, recu, total, etat) => {
    if (!location.hash.startsWith('#/traduction')) return;
    if (etat !== 'run') return setTimeout(renderTraduction, 200);
    const p = document.getElementById(`trp-${n}`);
    if (p && total) p.textContent = t('{n} %', { n: Math.floor(recu / total * 100) }); else if (!p) renderTraduction();
  };
  document.querySelectorAll('[data-trdl]').forEach(b => b.onclick = () => {
    if (!window.Cartes) return;
    if (!(window.Maint ? Maint.online() : navigator.onLine)) return toast(t('Pas de réseau'));
    tradTexte = $('#trq').value;
    // La langue s'installe d'un coup : la taille annoncée est celle de tous ses fichiers, pas de la seule ligne touchée.
    const noms = langueManque([tradDe, tradVers].filter(c => c !== 'fr'), [b.dataset.trdl]);
    carteAccord(noms, () => { noms.forEach(n => Cartes.telecharger(n)); setTimeout(renderTraduction, 300); });
  });
  if ($('#trcam')) $('#trcam').onclick = () => { if (window.OCR && moteurOcrPret()) OCR.photo(); };
  if ($('#trgal')) $('#trgal').onclick = () => { if (window.OCR && moteurOcrPret()) OCR.gallery(); };
  // Photo prise pendant que la page était rechargée (Android a fermé l'app derrière l'appareil photo).
  if (window.OCR && OCR.prete && OCR.prete()) setTimeout(() => onOCRImage(true));
  // Dictionnaire (2.0.36) : mot sélectionné dans le texte, ou mot touché dans la traduction.
  const q = $('#trq'), mot = $('#trmot');
  if (q && mot) {
    const sel = () => {
      const m = q.value.slice(q.selectionStart, q.selectionEnd).trim();
      const ok = m.length >= 2 && m.length <= 40 && /^\p{L}[\p{L}'’ -]*$/u.test(m);
      mot.hidden = !ok;
      if (ok) mot.querySelector('span').textContent = m;
    };
    ['select', 'selectionchange', 'keyup', 'pointerup'].forEach(ev => q.addEventListener(ev, sel));
    mot.onclick = () => dicoFenetre(mot.querySelector('span').textContent, tradDe);
    $('#trout').onclick = e => { if (e.target.classList.contains('dico-m')) dicoFenetre(e.target.textContent, tradVers); };
  }
  if ($('#trgo')) $('#trgo').onclick = async () => {
    tradTexte = $('#trq').value.trim();
    if (!tradTexte) return;
    const out = $('#trout'), go = $('#trgo');
    go.disabled = true; out.textContent = t('Préparation…');
    const t0 = Date.now();
    try {
      const m = await tradCharge();
      for (const [x, y] of etapes) await tradModele(m, x, y);
      out.textContent = t('Traduction…');
      const [r] = await m.appel('translate', { models: etapes.map(([x, y]) => ({ from: x, to: y })), texts: [{ text: tradTexte, html: false }] });
      out.innerHTML = dicoMotsHtml(r.target.text);
      out.dataset.temps = `${((Date.now() - t0) / 1000).toFixed(1)} s`;
    } catch (err) {
      out.textContent = t('Échec de la traduction : {erreur}', { erreur: err.message });
    }
    go.disabled = false;
  };
}
window.renderTraduction = renderTraduction; // page ouverte par app.js (TOOLS)
window.tradPhoto = tradPhoto; // onOCRImage (trad.js)
