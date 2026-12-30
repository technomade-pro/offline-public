// ----- Page Mes documents et texte des PDF : pont Java Documents (Documents.java) -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// documents.js garde la liste des documents trouvés par la recherche, les médicaments et la relecture au démarrage.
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
window.renderDocuments = renderDocuments; // page ouverte par app.js (TOOLS)
