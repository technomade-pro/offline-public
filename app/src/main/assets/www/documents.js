// ----- Médicaments et Mes documents (2.0.35) -----
// Chargé avant app.js : les fonctions d'app.js (renderPage, icon, fold, escapeHtml…) ne servent qu'à l'appel.

// Médicaments : base publique de l'ANSM (medicaments.js, fabriqué par tools/build-medicaments.mjs), chargée à la
// première recherche. Entrée : [nom, forme, voies, substances, conditions de prescription, 0/1 princeps/2 générique].
let MEDS = null, medsChargement = null;
function chargerMedicaments() {
  if (MEDS) return Promise.resolve(MEDS);
  if (!medsChargement) medsChargement = new Promise(ok => {
    const s = document.createElement('script');
    s.src = 'medicaments.js';
    // En anglais, la recherche porte sur le nom français et le nom anglais de la substance.
    const pret = () => { MEDS = (window.MEDICAMENTS || []).map(m => ({ m, f: fold(m[0] + ' ' + m[3] + (window.MEDICAMENTS_EN ? ' ' + m[3].split(' ; ').map(x => substanceTrad(x).join('')).join(' ') : '')) })); ok(MEDS); };
    s.onload = () => {
      if (LANGUE !== 'en') return pret();
      const e = document.createElement('script');
      e.src = 'medicaments-en.js';
      e.onload = e.onerror = pret;
      document.head.appendChild(e);
    };
    s.onerror = () => { MEDS = []; ok(MEDS); };
    document.head.appendChild(s);
  });
  return medsChargement;
}
// Traductions de medicaments-en.js (fabriqué par tools/build-medicaments-en.mjs) ; un texte sans traduction reste en français.
function medTrad(genre, x) {
  const o = window.MEDICAMENTS_EN && MEDICAMENTS_EN[genre];
  return o && Object.prototype.hasOwnProperty.call(o, x) ? o[x] : x;
}
// Substance et dosage « Nom 1,5 mg » : [nom, dosage]. Les nombres ne sont pas traduits, ils reprennent leur place (« # »).
function substanceTrad(x) {
  const nom = x.replace(/\s+\d.*$/, ''), dose = x.slice(nom.length), nombres = dose.match(/\d+/g) || [];
  let i = 0;
  const d = medTrad('dosages', dose.replace(/\d+/g, '#')).replace(/#/g, () => nombres[i++]), n = medTrad('substances', nom);
  return n ? [n, d] : ['', d.trim()];
}
// Tous les mots cherchés doivent apparaître ; le nom qui commence par le premier mot passe devant.
function chercherMedicaments(q, max = 60) {
  if (!MEDS) return [];
  const mots = fold(q).split(/[\s,;]+/).filter(w => w.length >= 2);
  if (!mots.length || mots.join('').length < 3) return [];
  const res = [];
  for (const e of MEDS) {
    if (!mots.every(w => e.f.includes(w))) continue;
    res.push([e.f.startsWith(mots[0]) ? 0 : fold(e.m[0]).includes(mots[0]) ? 1 : 2, e.m]);
  }
  return res.sort((a, b) => a[0] - b[0]).slice(0, max).map(r => r[1]);
}
// Fiche de l'encyclopédie qui porte le nom de la substance (« Paracétamol »), s'il y en a une.
let medFiches = null;
function ficheSubstance(nom) {
  if (!medFiches) {
    medFiches = {};
    // nom : titre français, celui de la base de médicaments, gardé quand l'article est en anglais.
    for (const id of Object.keys(TITLE)) if (MED.art[id]) medFiches[fold(MED.art[id].nom || TITLE[id])] = id;
  }
  return medFiches[fold(nom)] || null;
}
function substancesHtml(s) {
  return s.split(' ; ').map(x => {
    const nom = x.replace(/\s+\d.*$/, '').trim(), id = ficheSubstance(nom), [n, dose] = window.MEDICAMENTS_EN ? substanceTrad(x) : [nom, x.slice(nom.length)];
    return id ? `<a href="#/c/${id}">${escapeHtml(n)}</a>${escapeHtml(dose)}` : escapeHtml(n + dose);
  }).join(' · ');
}
function medHtml(m) {
  const tag = m[5] === 1 ? `<i class="wtag">${t('Princeps')}</i>` : m[5] === 2 ? `<i class="wtag">${t('Générique')}</i>` : '';
  // Le nom de la boîte reste en français, avec sa forme : en anglais, la forme traduite s'ajoute avant la voie.
  const infos = window.MEDICAMENTS_EN
    ? [medTrad('formes', m[1]), m[2].split(', ').map(v => medTrad('voies', v)).join(', '), m[4].split(' ; ').map(c => medTrad('conditions', c)).join(' ; ')].filter(Boolean).join(' · ')
    : m[2] + (m[4] ? ' · ' + m[4] : '');
  return `<div class="medoc"><b>${escapeHtml(m[0])}</b>${tag}
    ${m[3] ? `<span class="medoc-s">${substancesHtml(m[3])}</span>` : ''}
    <small>${escapeHtml(infos)}</small></div>`;
}
let medQuery = '';
function renderMedicaments() {
  renderPage(t('Médicaments'), `<div class="notes">${uiSearch(`id="medq" placeholder="${t('Nom ou substance')}" aria-label="${t('Nom ou substance')}" value="${escapeHtml(medQuery)}"`)}
    ${avisLigne()}<div id="medr"></div><p class="attrib" id="meda"></p></div>`);
  const input = $('#medq');
  const draw = () => {
    medQuery = input.value;
    const r = chercherMedicaments(medQuery);
    $('#medr').innerHTML = (r.length ? `<div class="plist">${r.map(medHtml).join('')}</div>` : '') +
      (medQuery.trim().length >= 3 && MEDS && !r.length ? `<p class="empty">${t('Aucun médicament trouvé')}</p>` : '');
    if (window.MEDICAMENTS_DATE) $('#meda').textContent = t('Source : base publique des médicaments, ANSM, {date}', { date: window.MEDICAMENTS_EN ? MEDICAMENTS_EN.date : MEDICAMENTS_DATE });
  };
  input.addEventListener('input', draw);
  chargerMedicaments().then(() => { if (input.isConnected) draw(); });
  if (!medQuery) input.focus();
  avisFenetre(LANGUE === 'fr');
}

// ----- Mes documents : pont Java Documents (Documents.java) -----
const DOCS = () => window.Documents && Documents.dossier ? Documents : null;
function tailleTxt(o) {
  return o < 1024 ? t('{n} o', { n: o }) : o < 1048576 ? t('{n} Ko', { n: Math.round(o / 1024) }) : t('{n} Mo', { n: (o / 1048576).toFixed(1).replace('.', DECIMALE) });
}
function docIcone(n) {
  const e = (n.split('.').pop() || '').toLowerCase();
  return icon(['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic'].includes(e) ? 'image' : 'note');
}
function docHtml(d) {
  const info = [d.p, d.x ? '' : d.s ? tailleTxt(d.s) : '', d.m ? new Date(d.m).toLocaleDateString(LOCALE) : ''].filter(Boolean).join(' · ');
  return `<button class="doc" data-u="${escapeHtml(d.u)}">${docIcone(d.n)}<span><b>${escapeHtml(d.n)}</b>
    ${d.x ? `<span class="doc-x">${escapeHtml(d.x)}</span>` : ''}${info ? `<small>${escapeHtml(info)}</small>` : ''}</span></button>`;
}
function docsClic(root) {
  root.querySelectorAll('.doc[data-u]').forEach(b => b.onclick = () => DOCS() && Documents.ouvrir(b.dataset.u));
}
let docFiltre = '';
function renderDocuments() {
  const D = DOCS();
  const nom = D ? D.dossier() : '';
  if (!nom) {
    renderPage(t('Mes documents'), `<div class="notes"><button class="btn" id="docpick">${icon('plus')} ${t('Choisir un dossier')}</button></div>`);
    $('#docpick').onclick = () => D ? D.choisir() : toast(t('Disponible dans l’application'));
    window.onDocuments = () => { if (location.hash.startsWith('#/documents')) renderDocuments(); };
    return;
  }
  renderPage(t('Mes documents'), `<div class="notes">${uiSearch(`id="docq" placeholder="${t('Chercher dans les documents')}" aria-label="${t('Chercher dans les documents')}" value="${escapeHtml(docFiltre)}"`)}
    <div class="plist"><div class="prow">${pic('folder')}<span>${escapeHtml(nom)}</span><button class="p-act" id="docchg">${t('Changer')}</button></div></div>
    <div id="docl"></div></div>`);
  $('#docchg').onclick = () => D.choisir();
  const input = $('#docq');
  const draw = () => {
    docFiltre = input.value;
    const q = docFiltre.trim();
    const l = JSON.parse(q.length >= 2 ? D.chercher(q) : D.liste());
    $('#docl').innerHTML = (l.length ? `<div class="plist">${l.map(docHtml).join('')}</div>` : '') ||
      (q.length >= 2 ? `<p class="empty">${t('Aucun document trouvé')}</p>` : D.occupe() ? `<p class="empty">${t('Lecture du dossier…')}</p>` : `<p class="empty">${t('Dossier vide')}</p>`);
    docsClic($('#docl'));
  };
  input.addEventListener('input', draw);
  window.onDocuments = () => { if (input.isConnected) draw(); };
  window.onDocumentsErreur = () => toast(t('Aucune application pour ouvrir ce fichier'));
  draw();
  D.relire();
}

// Résultats de la recherche de l'accueil : documents et médicaments, sous les résultats de la bibliothèque.
function rechercheExtraHtml(q, redraw) {
  q = q.trim();
  if (q.length < 3) return '';
  let h = '';
  const D = DOCS();
  if (D && D.dossier()) {
    const l = JSON.parse(D.chercher(q)).slice(0, 5);
    if (l.length) h += `<h2 class="res-h"><a href="#/documents">${t('Mes documents')}</a></h2>` + `<div class="plist">${l.map(docHtml).join('')}</div>`;
  }
  redraw = redraw || (() => { if ($('#q') && $('#q').value.trim() === q) renderResults(); });
  if (!MEDS) chargerMedicaments().then(redraw);
  const m = chercherMedicaments(q, 4);
  if (m.length) h += `<h2 class="res-h"><a href="#/medicaments" data-medq="${escapeHtml(q)}">${t('Médicaments')}</a></h2><div class="plist">${m.map(medHtml).join('')}</div>`;
  return h + dicoExtraHtml(q, redraw) + stockRechercheHtml(q);
}
function rechercheExtraClic(root) {
  docsClic(root);
  root.querySelectorAll('[data-medq]').forEach(a => a.addEventListener('click', () => { medQuery = a.dataset.medq; }));
  dicoExtraClic(root);
  stockRechercheClic(root);
}

// Texte des PDF : lu ici avec pdf.js (Mozilla, licence Apache 2.0, www/pdf/), un fichier après l'autre, puis rendu à
// Documents.java qui le garde en cache. pdf.js tourne sans Worker (pdf.worker.min.js chargé comme simple script).
let pdfjsPret = null, pdfEnCours = false;
function chargerPdfjs() {
  const script = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
  if (!pdfjsPret) pdfjsPret = script('pdf/pdf.min.js').then(() => script('pdf/pdf.worker.min.js')).then(() => window.pdfjsLib);
  return pdfjsPret;
}
async function textePdf(b64) {
  const lib = await chargerPdfjs();
  const bin = atob(b64), data = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
  const doc = await lib.getDocument({ data, isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise;
  let txt = '';
  for (let p = 1; p <= Math.min(doc.numPages, 80) && txt.length < 120000; p++) {
    const c = await (await doc.getPage(p)).getTextContent();
    txt += c.items.map(it => it.str + (it.hasEOL ? '\n' : ' ')).join('') + '\n';
  }
  doc.destroy();
  return txt.replace(/[ \t]+/g, ' ');
}
async function lirePdfs() {
  const D = DOCS();
  if (!D || !D.pdfAFaire || pdfEnCours) return;
  pdfEnCours = true;
  try {
    for (const f of JSON.parse(D.pdfAFaire())) {
      let txt = '';
      if (f.s <= 20 * 1048576) {
        const b64 = D.octets(f.u);
        if (b64) try { txt = await textePdf(b64); } catch (e) { txt = ''; }
      }
      D.pdfTexte(f.u, String(f.m), txt);
      await new Promise(r => setTimeout(r, 50));
    }
  } finally {
    pdfEnCours = false;
  }
  if (window.onDocuments) onDocuments();
}
window.onDocumentsLus = lirePdfs;
// Au démarrage : relecture du dossier (fichiers ajoutés ou modifiés depuis), après le reste.
setTimeout(() => { const D = DOCS(); if (D && D.dossier()) D.relire(); }, 6000);
