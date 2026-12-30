// ---------- Menu ----------
// Chaque rubrique se replie ; pour ajouter une fonction, ajouter une rubrique à cette liste.
// Tiroir supprimé (refonte, lot 4) : navigation du bas, Bibliothèque et Réglages le remplacent.

function encycloIndex(enc) {
  // Catégories repliables (état gardé) ; la première est ouverte tant qu'aucune ne l'a été (lot 6).
  const cats = MED.cats.filter(c => (c[2] || '') === enc);
  const first = foldFirst('med:', cats.map(([c]) => c));
  return '<nav class="toc">' + cats.map(([cat, ids]) => groupFold('med:' + cat, t(cat),
    `${seeAlsoCat(cat)}<section>${ids.map(id => chapterLink(id, TITLE[id])).join('')}</section>`, first(cat))).join('') + '</nav>';
}
// Première catégorie d'un index ouverte, si aucune de ses catégories n'est encore dépliée.
function foldFirst(prefix, names) {
  const f = store.get('fold', {});
  const none = !names.some(n => f[prefix + n]);
  return n => none && n === names[0];
}

// ----- Liens croisés Santé / Autonomie (refonte, lot 6, R3) -----
// L'intoxication relève de la santé, l'identification de l'autonomie : chaque fiche renvoie à l'autre côté.
const SEE_ALSO = [['m-amanite-phalloide', 'Champignons'], ['m-intoxication-par-les-champignons', 'Champignons'], ['m-grande-cigue', 'Plantes toxiques']]
  .filter(([id]) => MED.art[id]);
function seeAlsoChips(links) {
  return links.length ? `<div class="chips see-also"><span class="chips-ico" aria-hidden="true">${icon('link')}</span>${links.join('')}</div>` : '';
}
function seeAlsoCat(cat) {
  return seeAlsoChips(SEE_ALSO.filter(([, c]) => c === cat).map(([id]) => `<a class="chip" href="#/c/${id}">${t(ENCYCLO_TITLE)} › ${escapeHtml(TITLE[id])}</a>`));
}

// ----- Fil d'Ariane (refonte, lot 6) -----
// Fiche : encyclopédie › catégorie ; chapitre du manuel : Survie › niveau. Ni le mode d'emploi ni les crédits.
function crumbs(id) {
  let parts;
  if (MED.art[id]) {
    const enc = encOf(id), cat = MED.art[id].cat, book = enc ? AUTO : ENCYCLO;
    parts = [[`#/c/${book}`, TITLE[book]], [`#/c/${book}?s=${encodeURIComponent(cat)}`, t(cat)]];
  } else {
    const g = GROUPS.find(([name, l]) => name !== ABOUT && l.some(([c]) => c === id));
    if (!g) return '';
    parts = [['#/manuel', t(MANUAL)], [`#/manuel?s=${encodeURIComponent(g[0])}`, t(g[0])]];
  }
  return `<nav class="crumbs" aria-label="${t('Fil d’Ariane')}">${parts.map(([h, l]) => `<a href="${h}">${escapeHtml(l)}</a>`).join('<span aria-hidden="true">›</span>')}</nav>`;
}
// ----- Avertissement médical -----
// Une fenêtre à la première page médicale de chaque lancement, une ligne sur ces pages, un encadré sur Urgence, le texte
// entier dans les Crédits (content/*/Credits.md, comparé à celui-ci par tools/test-avis.mjs). Rien n'est enregistré.
const avisUrgence = () => t('En cas d’urgence, appelez le 15 ou le 112.');
// relu : faux pour les textes d'Offline ; vrai pour la base officielle des médicaments, affichée telle quelle en français.
const avisComplet = relu => [
  `${t('Les informations d’Offline sont fournies à titre informatif uniquement.')} ${relu ? '' : t('Elles n’ont pas été relues par un professionnel de santé.') + ' '}${t('Elles ne remplacent ni un avis médical, ni un diagnostic, ni un traitement.')}`,
  `${t('Consultez toujours un médecin.')} ${avisUrgence()}`,
  `${t('Vous utilisez ces informations sous votre propre responsabilité.')} ${t('Dans les limites prévues par la loi, l’éditeur d’Offline ne pourra en aucun cas être tenu responsable des conséquences de leur utilisation.')}`];
const avisLien = () => `<a href="#/c/Credits?s=${encodeURIComponent(t('Avertissement médical'))}">${t('Avertissement complet')}</a>`;
const avisLigne = () => `<div class="avis-l" role="note">${t('À titre informatif uniquement')} · ${avisLien()}</div>`;
const avisEncadre = () => `<aside class="health" role="note"><strong>${t('À titre informatif uniquement')}.</strong><small>${t('Ces textes n’ont pas été relus par un professionnel de santé et ne remplacent pas un avis médical. Consultez un médecin.')} ${avisUrgence()} ${avisLien()}</small></aside>`;
// Chapitres et catégories d'Autonomie qui donnent des soins : la ligne seule, sauf « Soigner », page médicale entière.
const AVIS_CHAPITRES = ['Medicine', 'Crises', 'Cold', 'Desert', 'Tropical', 'Sea', 'Water', 'Food', 'Plants', 'Poisonous-Plants', 'FishAndMollusks', 'Animals', 'DangerousArthropods', 'ManMadeHazards', 'Kits'];
const AVIS_CATEGORIES = ['Plantes toxiques', 'Champignons'];
const pageMedicale = id => id === 'Medicine' || (!!MED.art[id] && !encOf(id));
// Page ouverte et page d'avant (route, app.js) : jamais de fenêtre sur Urgence ni sur ce qu'on ouvre depuis elle.
// avisVu : 1 après la version réduite (médicaments en français), 2 après le texte entier, qui s'ouvre donc encore une fois.
let avisVu = 0, avisPage = '', avisAvant = '', avisDeja = 0;
function avisRoute(path) {
  if (path === avisPage) return;
  avisAvant = avisPage;
  avisPage = path;
  // Page changée sans fermer la fenêtre (raccourci Urgence d'Android, notification) : elle s'efface et reste à lire.
  const ouverte = document.querySelector('.modal.avis-m');
  if (ouverte) { ouverte.remove(); avisVu = avisDeja; }
}
function avisFenetre(relu = false) {
  const niveau = relu ? 1 : 2;
  if (avisVu >= niveau || avisPage === '/urgence' || avisAvant === '/urgence') return;
  avisDeja = avisVu;
  avisVu = niveau;
  const box = document.createElement('div');
  box.className = 'modal avis-m';
  box.innerHTML = `<div class="modal-card"><h2>${t('Avertissement médical')}</h2><div class="avis-t" id="avistxt" tabindex="0">${avisComplet(relu).map(p => `<p>${p}</p>`).join('')}</div>
    <div class="actions"><button class="btn solid" id="avisok">${t('J’ai compris')}</button></div></div>`;
  box.setAttribute('aria-describedby', 'avistxt');
  openDialog(box);
  $('#avisok').onclick = () => box.remove();
}

// Fiches de Santé : avertissement et date de la version (Q3) ; date de relecture si la fiche a été relue.
function healthNote(id) {
  const a = MED.art[id];
  if (!a || encOf(id)) return AVIS_CHAPITRES.includes(id) || (a && AVIS_CATEGORIES.includes(a.cat)) ? avisLigne() : '';
  return `<aside class="health" role="note"><strong>${t('Ne remplace pas un avis médical')}</strong><small>${t('Mise à jour le {date}', { date: a.date })}${a.relu ? ` · ${t('Relue le {date}', { date: a.relu })}` : ''}</small>${avisLigne()}</aside>`;
}

// Consigne officielle française ajoutée par Offline à un article anglais (content/notes-en.json), séparée du texte de Wikipédia.
function offlineNote(id) {
  const n = MED.art[id] && MED.art[id].note;
  return n ? `<aside class="lec-avis offline-note" role="note"><p><b>${t('Note d’Offline')}</b></p>${MD.render(n.md, { link: x => x, img: s => s, task: () => '' })}
    <p><small>${n.src.map(([l, u]) => `<a href="${u}">${escapeHtml(l)}</a>`).join(' · ')}</small></p></aside>` : '';
}

function medFoot(id) {
  const a = MED.art[id];
  // Au plus trois parties par chapitre, douze au total.
  const perChap = {};
  const links = (getBacklinks()[id] || []).filter(l => (perChap[l.id] = (perChap[l.id] || 0) + 1) <= 3).slice(0, 12);
  const chips = links.map(l => `<a class="chip" href="#/c/${l.id}?s=${encodeURIComponent(l.sec)}">${TITLE[l.id]}${l.sec ? ' › ' + escapeHtml(l.sec) : ''}</a>`).join('');
  const also = seeAlsoChips(SEE_ALSO.filter(([m]) => m === id).map(([, c]) => `<a class="chip" href="#/c/${AUTO}?s=${encodeURIComponent(c)}">${t(AUTO_TITLE)} › ${escapeHtml(t(c))}</a>`));
  return `<div class="med-foot">${also}${chips ? `<div class="chips"><span class="chips-ico" aria-hidden="true">${icon('link')}</span>${chips}</div>` : ''}
    <p class="attrib">${t('Wikipédia · {titre} · version {v} du {date} · CC BY-SA 4.0', { titre: LANGUE === 'en' ? `<a href="https://${a.fr ? 'fr' : 'en'}.wikipedia.org/w/index.php?oldid=${a.rev}">${escapeHtml(a.w)}</a>` : escapeHtml(a.w), v: a.rev, date: a.date })}${a.mod ? ` · ${t('modifié')}` : ''}${a.note ? ` · ${t('note ajoutée par Offline')}` : ''}</p></div>`;
}

// Résultats de recherche, communs à l'accueil et à la Bibliothèque ; le nombre est annoncé.
function resultsHtml(q, results, tools = []) {
  return (tools.length ? `<div class="tool-res">${tools.map(o =>
      `<a class="tool-r" href="${o.h}">${icon(o.k)}<span>${t(o.l)}</span></a>`).join('')}</div>` : '') + (results.length
    ? results.map(r => `<a class="result" href="#/c/${r.id}?q=${encodeURIComponent(q.trim())}">
        <span class="rt">${r.title}<small>${r.med ? `<i class="wtag">${t(encOf(r.id) ? AUTO_TITLE : ENCYCLO_TITLE)}</i>` : ''}${r.count || ''}</small></span>
        ${r.snippet ? `<span class="rs">${r.snippet}</span>` : ''}</a>`).join('')
    : (q.trim().length >= 2 && !tools.length ? `<p class="empty">${t('Aucun résultat. Vérifiez l’orthographe ou essayez un mot plus court.')}</p>` : ''));
}
function sayResults(q, n) {
  clearTimeout(searchSay);
  if (q.trim().length >= 2) searchSay = setTimeout(() => announce(n ? t('{n} résultat|{n} résultats', { n }) : t('Aucun résultat')), 700);
}
function renderResults() {
  const q = $('#q').value;
  const results = search(q), tools = searchTools(q);
  $('#panes').hidden = $('#paneDots').hidden = !!q.trim();
  $('#results').hidden = !q.trim();
  // Mes documents et Médicaments (2.0.35, documents.js) : sous les résultats de la bibliothèque.
  const extra = rechercheExtraHtml(q);
  $('#results').innerHTML = (extra && !results.length && !tools.length ? '' : resultsHtml(q, results, tools)) + extra;
  rechercheExtraClic($('#results'));
  sayResults(q, results.length + tools.length + (extra ? 1 : 0));
}
let searchSay;

$('#q').addEventListener('input', () => {
  renderResults();
  history.replaceState(null, '', $('#q').value.trim() ? '#/?q=' + encodeURIComponent($('#q').value) : '#/');
});

// ---------- Chapitre ----------
// Partager et imprimer une fiche (2.59), par les ponts déjà là : partage de texte d'Android et impression de la page.
// Tout le texte affiché part, avertissements et sources compris.
const ficheTexte = () => [$('#title').textContent, ...[...$('#content').children].filter(e => !e.matches('.crumbs, .ch-toc, .print-only, .noprint')).map(e => e.innerText.trim())].filter(Boolean).join('\n\n');
function ficheShare() { if (window.Device && Device.shareText) Device.shareText(ficheTexte()); else toast(t('Partage indisponible')); }
function fichePrint() { if (window.Impression) Impression.print(`Offline - ${$('#title').textContent}`); else window.print(); }
// f : fiche du chapitre Eau (eau.js), ou « tout » pour le chapitre entier. Une recherche ou un titre visé ouvre toujours
// le chapitre entier, où se trouvent les mots et les ancres.
function renderChapter(id, q, s, f) {
  const isMed = !!MED.art[id];
  const seq = isMed ? MED_IDS.filter(m => encOf(m) === encOf(id)).map(m => [m, TITLE[m]]) : id === ENCYCLO || id === AUTO ? [] : CHAPTERS;
  const idx = seq.findIndex(([c]) => c === id);
  let taskN = 0;
  const ctx = {
    img: src => 'img/' + src.replace(/^.*\//, ''),
    link: (txt, href) => {
      if (href.startsWith('#/')) return `<a href="${href}">${txt}</a>`;
      if (href.startsWith('#')) return `<a href="#" data-anchor="${href.slice(1)}">${txt}</a>`;
      if (CONTENT[href]) return `<a href="#/c/${href}">${txt}</a>`;
      return txt;
    },
    task: () => `${id}:${taskN++}`,
  };
  $('#title').textContent = TITLE[id];
  // Fiches et chapitres : colonne de lecture d'environ 70 caractères sur grand écran (lot 9) ; pas les index.
  document.body.classList.toggle('chapter', id !== ENCYCLO && id !== AUTO);
  const eau = id === 'Water' && !q && !s && f !== 'tout' ? eauFiches(CONTENT[id]) : null, fiche = eau && eau[f] ? EAU_FICHES.find(([k]) => k === f) : null;
  // La position de lecture n'est gardée que pour le chapitre entier.
  if (eau) current = null;
  if (fiche) {
    $('#title').textContent = fiche[2];
    $('#content').innerHTML = `<p class="print-only print-t">${escapeHtml(fiche[2])}</p>${avisLigne()}${eauFicheHtml(eau[f], ctx)}`;
    lectureMarque();
    linkify($('#content'), id);
  } else if (eau) {
    $('#content').innerHTML = eauAccueil();
    eauWire(() => renderChapter(id));
  } else if (id === ENCYCLO || id === AUTO) $('#content').innerHTML = encycloIndex(id === AUTO ? 'auto' : '');
  else {
    // Mode d'emploi : en-tête de l'export PDF (menu ⋮, style.css @media print).
    const pdf = id === 'Guide' ? `<h1 class="print-only">Offline · ${t('Mode d’emploi')}</h1><p class="print-only attrib">${t('Version {v}', { v: versionTxt() })} · ${new Date().toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })}</p>` : `<p class="print-only print-t">${escapeHtml(TITLE[id])}</p>`;
    $('#content').innerHTML = pdf + crumbs(id) + healthNote(id) + offlineNote(id) + MD.render(CONTENT[id], ctx) + (isMed ? medFoot(id) : '');
    linkify($('#content'), id);
    lectureMarque();
    chapterToc();
    if (window.voixInit) voixInit(); // voix.js
  }

  const prev = seq[idx - 1], next = seq[idx + 1];
  $('#pager').innerHTML = fiche ? '' :
    (prev ? `<a href="#/c/${prev[0]}" class="prev">${icon('back')} ${prev[1]}</a>` : '<span></span>') +
    (next ? `<a href="#/c/${next[0]}" class="next">${next[1]} ${CHEV}</a>` : '<span></span>');

  // Favoris (2.0.15) : dans le menu ⋮ de chaque fiche, et non plus en étoile dans la barre (aucune icône au milieu).
  $('#fav').hidden = true;
  const plus = MORE['/c/' + id] || [], sommaire = id === ENCYCLO || id === AUTO || (eau && !fiche);
  const ouvreMenu = () => openMore([...plus, ...(sommaire || !window.voixMenu ? [] : voixMenu()), [favs().includes(id) ? 'Retirer des favoris' : 'Ajouter aux favoris', () => {
    toggleFav(id);
    toast(favs().includes(id) ? 'Ajouté aux favoris' : 'Retiré des favoris', true);
  }], ...(sommaire ? [] : [['Partager', ficheShare]]),
  ...(sommaire || id === 'Guide' ? [] : [['Imprimer', fichePrint]])]);
  $('#more').hidden = false;
  $('#more').onclick = ouvreMenu;

  const checks = store.get('tasks', {});
  const boxes = [...document.querySelectorAll('#content input[data-task]')];
  boxes.forEach(b => {
    b.checked = !!checks[b.dataset.task];
    b.addEventListener('change', () => {
      const c = store.get('tasks', {});
      if (b.checked) c[b.dataset.task] = 1; else delete c[b.dataset.task];
      store.set('tasks', c);
      syncReset();
    });
  });
  const reset = $('#reset');
  const syncReset = () => { reset.hidden = !boxes.some(b => b.checked); };
  reset.onclick = () => {
    const c = store.get('tasks', {});
    boxes.forEach(b => { b.checked = false; delete c[b.dataset.task]; });
    store.set('tasks', c);
    syncReset();
  };
  syncReset();

  const norm = x => x.replace(/\s+/g, ' ').trim();
  // Encyclopédies : ?s=<catégorie> (menu Apprendre) déplie la catégorie et l'affiche en haut.
  const cat = s && [...document.querySelectorAll('#content details[data-fold]')].find(d => d.dataset.fold === 'med:' + s);
  if (cat) cat.open = true;
  // Fiche en anglais ouverte par le titre français d'une partie : titre de même rang.
  const titres = [...document.querySelectorAll('#content h1, #content h2, #content h3')].filter(h => !h.matches('.print-only'));
  const target = cat || (s && (titres.find(h => norm(h.textContent) === norm(s)) || titres[(TITRES_FR[id] || []).findIndex(x => norm(x) === norm(s))]));
  if (q) highlight(q);
  else if (eau) window.scrollTo(0, fiche ? 0 : eauHaut);
  else if (target) target.scrollIntoView({ block: 'start' });
  else {
    const pos = store.get('scroll', {})[id];
    window.scrollTo(0, pos || 0);
  }
  if (pageMedicale(id)) avisFenetre();
}

function highlight(q) {
  const words = queryWords(q).map(searchPat);
  if (!words.length) return;
  const walker = document.createTreeWalker($('#content'), NodeFilter.SHOW_TEXT);
  const hits = [], nodes = [];
  for (let n; (n = walker.nextNode());) nodes.push(n);
  for (const n of nodes) {
    // Correspondance insensible aux accents : on replie caractère par caractère pour garder les positions.
    const chars = [...n.data].map(ch => fold(ch));
    const folded = chars.join('');
    // Débuts de mots seulement, comme la recherche ; positions triées, sans chevauchement.
    const ranges = words.flatMap(w => wordHits(folded, w)).sort((x, y) => x[0] - y[0])
      .filter((r, i, all) => !i || r[0] >= all[i - 1][0] + all[i - 1][1]);
    if (!ranges.length) continue;
    const map = [];
    chars.forEach((c, i) => { for (let k = 0; k < c.length; k++) map.push(i); });
    const orig = [...n.data];
    const frag = document.createDocumentFragment();
    let last = 0;
    for (const [r, len] of ranges) {
      const a = map[r], b = map[r + len - 1] + 1;
      if (a < last) continue;
      frag.append(orig.slice(last, a).join(''));
      const m = document.createElement('mark');
      m.textContent = orig.slice(a, b).join('');
      frag.append(m);
      hits.push(m);
      last = b;
    }
    frag.append(orig.slice(last).join(''));
    n.replaceWith(frag);
  }
  if (hits.length) {
    const details = hits[0].closest('details');
    if (details) details.open = true;
    hits[0].classList.add('current');
    hits[0].scrollIntoView({ block: 'center' });
  } else window.scrollTo(0, 0);
}

$('#content').addEventListener('click', e => {
  // Version de l'article sur Wikipédia (attribution en anglais) : navigateur du téléphone.
  const wiki = e.target.closest('.attrib a[href^="https:"], .offline-note a[href^="https:"]');
  if (wiki) { e.preventDefault(); if (window.Device) Device.openUrl(wiki.href); else window.open(wiki.href, '_blank', 'noopener'); return; }
  const a = e.target.closest('a[data-anchor]');
  if (!a) return;
  e.preventDefault();
  const t = document.getElementById(a.dataset.anchor) || document.querySelector(`[name="${CSS.escape(a.dataset.anchor)}"]`);
  // Un appui dans le sommaire le referme, pour ne pas le retrouver ouvert en remontant.
  const toc = a.closest('details.ch-toc');
  if (toc) toc.open = false;
  if (t) t.scrollIntoView({ block: 'start' });
});

// Mise en page des chapitres et des fiches (2.59) : des classes seulement, lues par style.css ; aucun texte ajouté ni déplacé.
// Avertissements (« ATTENTION », « AVERTISSEMENT », « Urgence »), remarques, légendes de figure et sous-titres en gras.
function lectureMarque() {
  document.querySelectorAll('#content :is(blockquote, p)').forEach(e => {
    const b = e.querySelector(e.tagName === 'P' ? ':scope > strong' : 'p > strong'), t = e.textContent.trim();
    if (!b || b.tagName !== 'STRONG' || !t.startsWith(b.textContent.trim())) return;
    if (e.tagName === 'P' && e.closest('blockquote, li, .health, .eau-avis')) return;
    const debut = b.textContent.trim();
    if (/^(attention|avertissement|urgence et réseau|caution|warning|emergency and network)/i.test(debut)) e.classList.add('lec-avis');
    else if (/^(remarque|note\b)/i.test(debut)) e.classList.add('lec-note');
    else if (e.tagName === 'P' && /^(Figure|Fig\.|Tableau|Table) [\dA-Z]/.test(debut)) e.classList.add('lec-leg');
    else if (e.tagName === 'P' && debut === t && t.length < 90 && t === t.toUpperCase()) e.classList.add('lec-st');
  });
}

// ----- Sommaire d'un chapitre, d'une fiche ou du mode d'emploi (2.0) -----
// Liste déroulante en tête de page, à partir de trois titres : sections (h2) et sous-sections (h3, en retrait).
// Jusqu'à quatre niveaux (h1 à h4) : le plus haut niveau présent dans la page est le premier niveau du sommaire.
function chapterToc() {
  const hs = [...document.querySelectorAll('#content h1, #content h2, #content h3, #content h4')].filter(h => !h.closest('.med-foot, .print-only, details') && h.textContent.trim());
  if (hs.length < 3) return;
  hs.forEach((h, i) => { if (!h.id) h.id = `sec-${i}`; });
  const top = Math.min(...hs.map(h => +h.tagName[1]));
  const d = document.createElement('details');
  d.className = 'ch-toc';
  d.innerHTML = `<summary>${t('Sommaire')}<small>${t('{n} parties', { n: hs.length })}</small></summary><nav aria-label="${t('Sommaire')}"><ol>${hs.map(h =>
    `<li class="n${Math.min(+h.tagName[1] - top, 3)}"><a href="#" data-anchor="${h.id}">${escapeHtml(h.textContent.trim())}</a></li>`).join('')}</ol></nav>`;
  // Après le fil d'Ariane et l'encadré santé, avant le texte.
  const after = [...document.querySelectorAll('#content > .crumbs, #content > .health, #content > .avis-l, #content > .print-only')].pop();
  if (after) after.after(d); else $('#content').prepend(d);
}

// ---------- Pages simples (Manuel, Boussole) ----------
// Rubrique repliable (Carte, Ressources) : fermée par défaut, état gardé.
function groupFold(k, title, inner, open = false) {
  return `<details class="gfold" data-fold="${escapeHtml(k)}"${open || store.get('fold', {})[k] ? ' open' : ''}><summary class="wx-h">${title}</summary>${inner}</details>`;
}
document.addEventListener('toggle', e => {
  const d = e.target;
  if (!d.dataset || !d.dataset.fold) return;
  const f = store.get('fold', {});
  if (d.open) f[d.dataset.fold] = 1; else delete f[d.dataset.fold];
  store.set('fold', f);
  // Carte : ouvrir une rubrique referme les autres (1.75).
  if (d.open && /^(map|res):/.test(d.dataset.fold)) document.querySelectorAll('#content details[data-fold][open]').forEach(o => { if (o !== d && /^(map|res):/.test(o.dataset.fold)) o.open = false; });
}, true);
// Outils à onglets : glisser le doigt à gauche ou à droite passe à l'onglet voisin (1.75).
let swipe = null;
// Un glissement dans une zone qui défile sur le côté (heures de la Météo…) la fait défiler, sans changer d'onglet.
const inHScroll = el => {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
  }
  return false;
};
document.addEventListener('touchstart', e => {
  const t = e.touches[0];
  swipe = e.touches.length === 1 && !document.body.classList.contains('home') && $('#content .tabs') && !e.target.closest('input, textarea, select, .tabs, .ckeys, .chips, .seg') && !inHScroll(e.target)
    ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!swipe) return;
  const t = e.changedTouches[0], dx = t.clientX - swipe.x, dy = t.clientY - swipe.y, dt = Date.now() - swipe.t;
  swipe = null;
  if (Math.abs(dx) < 80 || Math.abs(dx) < 2 * Math.abs(dy) || dt > 600) return;
  const tabs = [...document.querySelectorAll('#content .tabs a')], next = tabs[tabs.findIndex(a => a.classList.contains('on')) + (dx < 0 ? 1 : -1)];
  if (next) location.replace(next.getAttribute('href'));
}, { passive: true });
function renderPage(title, html, s) {
  const page = '#' + location.hash.replace(/^#/, '').split('?')[0], tabs = toolTabs(page);
  if (tabs) { if (title === t(tabs[2])) title = tabs[0]; html = tabs[1] + html; }
  $('#title').textContent = title;
  $('#fav').hidden = true;
  $('#reset').hidden = true;
  $('#pager').innerHTML = '';
  $('#content').innerHTML = html;
  // Changer d'onglet ne s'ajoute pas à l'historique : « Retour » quitte l'outil.
  document.querySelectorAll('#content .tabs a').forEach(a => a.onclick = e => { e.preventDefault(); location.replace(a.getAttribute('href')); });
  const target = s && [...document.querySelectorAll('#content h2, #content summary')].find(h => h.textContent === s || h.textContent === t(s));
  if (target && target.parentElement.tagName === 'DETAILS') target.parentElement.open = true;
  if (target) target.scrollIntoView({ block: 'start' });
  else window.scrollTo(0, 0);
}

