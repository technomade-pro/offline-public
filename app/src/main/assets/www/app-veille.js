// ----- Page Veille nationale -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Téléchargement, niveaux et consignes restent dans donnees.js : l'accueil, la météo et la veille d'Android s'en servent.
// Courbe avec son échelle : valeurs haute et basse à gauche (fmt), dates de début et de fin dessous.
// zero : l'axe part de 0 (parts en %), pour ne pas grossir de petites variations.
function spark(points, color, fmt = v => String(v), zero = false) {
  const pts = points.filter(p => p[1] != null);
  if (pts.length < 2) return '';
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = zero ? 0 : Math.min(...ys), y1 = Math.max(...ys);
  if (y1 - y0 < 1e-9) { y1 = y0 + (Math.abs(y0) || 1) * 0.5; if (!zero) y0 -= (y1 - y0); }
  if (zero) y1 *= 1.15;
  const X = x => 4 + (x - x0) / (x1 - x0 || 1) * 292, Y = y => 56 - (y - y0) / (y1 - y0 || 1) * 48;
  const short = x1 - x0 < 36 * 3600e3;
  const day = ms => new Date(ms).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
  const multi = day(x0) !== day(x1);
  const when = ms => short ? (multi ? `${day(ms)} ${fmtTime(new Date(ms))}` : fmtTime(new Date(ms))) : day(ms);
  return axisWrap(`<svg class="obs-spark" viewBox="0 0 300 60" preserveAspectRatio="none"><line x1="0" x2="300" y1="8" y2="8" class="spark-g"/><line x1="0" x2="300" y1="56" y2="56" class="spark-g"/>
    <polyline fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke" points="${pts.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}"/></svg>`,
    fmt(y1), fmt(y0), when(x0), when(x1));
}
const pill = (l, text) => `<span class="lvl-pill ${lvlClass(l)}">${escapeHtml(text || lvlText(l))}</span>`;
// Carte de vigilance Météo-France (couleurs de l'archive, contours IGN dans departements.js) : onglets Aujourd'hui
// et Demain, département de l'utilisateur entouré, un appui sur un département affiche son nom et sa couleur.
const VIGI_COL = { 1: '#31aa35', 2: '#fff600', 3: '#ffb82b', 4: '#cc0000' };
const VIGI_NAME = { 1: t('vert'), 2: t('jaune'), 3: t('orange'), 4: t('rouge') };
let vigiDay = 'J';
function vigiSvg(m, dep, day) {
  if (typeof VIGI_DEPTS === 'undefined' || !m.map || !m.map[day]) return '';
  const c = m.map[day], fill = k => VIGI_COL[c[k]] || '#c9c4ba';
  const [w, hh] = VIGI_VIEW, [bx, by, bs] = VIGI_BOX;
  const part = (k, d) => `<path d="${d}" fill="${fill(k)}" data-d="${k}"${k === dep ? ' class="me"' : ''}/>`;
  return `<svg class="vigi" viewBox="-14 -14 ${w + 28} ${hh + 28}" role="img" aria-label="${t('Carte de vigilance')}">
    <g class="deps">${VIGI_DEPTS.map(([k, , d]) => part(k, d)).join('')}</g>
    <rect x="${bx}" y="${by}" width="${bs}" height="${bs}" class="box"/><g class="deps">${VIGI_IDF.map(([k, d]) => part(k, d)).join('')}</g>
    ${VIGI_DEPTS.filter(([k]) => k === dep).map(([k, , d]) => `<path d="${d}" class="me-line"/>`).join('')}</svg>`;
}
function vigiMap(m, dep) {
  if (!m.map) return '';
  return `${uiSeg(t('Jour'), [['J', t('Aujourd\x27hui')], ['J1', t('Demain')]], vigiDay, 'vday')}
    <div id="vigimap">${vigiSvg(m, dep, vigiDay)}</div><p class="vigi-info" id="vigiinfo"></p>`;
}
function vigiBind() {
  const s = store.get('obs', null);
  if (!s || !s.meteo || !$('#vigimap')) return;
  document.querySelectorAll('[data-vday]').forEach(a => a.onclick = () => {
    vigiDay = a.dataset.vday;
    document.querySelectorAll('[data-vday]').forEach(b => { b.classList.toggle('on', b === a); b.setAttribute('aria-pressed', String(b === a)); });
    $('#vigimap').innerHTML = vigiSvg(s.meteo, s.dep, vigiDay);
    $('#vigiinfo').textContent = '';
  });
  $('#vigimap').onclick = e => {
    const p = e.target.closest('[data-d]');
    if (!p) return;
    const k = p.dataset.d, n = (VIGI_DEPTS.find(x => x[0] === k) || [])[1] || k, c = (s.meteo.map[vigiDay] || {})[k];
    $('#vigiinfo').textContent = c ? t('{nom} ({dep}) : vigilance {couleur}', { nom: n, dep: k, couleur: VIGI_NAME[c] }) : t('{nom} ({dep}) : inconnue', { nom: n, dep: k });
  };
}
function renderObservatoire() {
  const s = store.get('obs', null);
  const d = new URLSearchParams(location.hash.split('?')[1] || '').get('d');
  const L = s ? obsLevels(s) : {};
  if (d === 'eau') eauTable(() => { if (/^#\/observatoire\?d=eau\b/.test(location.hash)) renderObservatoire(); });
  if (d && s) return renderObsDomain(d, s, L);
  let html = '';
  if (s) {
    const known = Object.values(L).filter(v => typeof v[0] === 'number');
    const top = known.length ? Math.max(...known.map(v => v[0])) : null;
    const oldest = Math.min(...Object.values(L).map(v => v[2]).filter(Boolean));
    html += `<div class="obs-global ${lvlClass(top)}"><b>${lvlText(top)}</b><small>${t('Données du {date} au plus ancien', { date: dataWhen(oldest) })}</small></div>`
      + `<div class="plist">${OBS_DOMAINS.map(([k, label, ic]) => {
        const v = L[k];
        return `<a class="prow obs-r ${lvlClass(v ? v[0] : null)}" href="#/observatoire?d=${k}">${pic(ic)}<span>${label}${v ? `<small>${escapeHtml(v[1]).replace(/\n/g, '<br>')}</small>` : ''}${pill(v ? v[0] : null)}</span><i class="chev" aria-hidden="true">${CHEV}</i></a>`;
      }).join('')}</div>`;
  }
  html += dataButton('observatoire', s, t('Télécharger les données'));
  renderPage(t('Veille nationale'), `<div class="notes obs-page">${html}</div>`);
  dataBind(obsDownload);
}
// Observatoire, carburants : la station la plus proche et la moins chère qui ont le carburant choisi.
function fuelObs() {
  const from = dataPos();
  if (!from) return '';
  const { fuel, near, cheap } = fuelBest(from);
  const row = (l, x) => dataRow(x, from, `${l} · ${carbuNom(fuel[0])} ${num(x.r[fuel[1]], 3)} €`);
  const rows = [near ? row(t('La plus proche'), near) : '', cheap && cheap !== near ? row(t('La moins chère'), cheap) : ''].join('');
  return rows ? `<h2 class="wx-h">${t('Autour de moi')}</h2><div class="plist places">${rows}</div>` : '';
}
function renderObsDomain(d, s, L) {
  dataPts = [];
  const dom = OBS_DOMAINS.find(([k]) => k === d) || OBS_DOMAINS[0];
  const v = L[d];
  let h = `<div class="obs-global ${lvlClass(v ? v[0] : null)}"><b>${v ? lvlText(v[0]) : t('Non disponible')}</b>${v ? `<small>${dataWhen(v[2])}</small>` : ''}</div>`;
  if (d === 'elec' && s.elec) {
    const e = s.elec, tot = Object.values(e.prod).reduce((a, b) => a + b, 0) || 1;
    h += `<h2 class="wx-h">${t('Production')} <small>${num(tot / 1000, 1)} GW</small></h2><div class="obs-bars">${FILIERES.filter(([k]) => e.prod[k] > 0).map(([k, l, c]) =>
      `<div class="obs-bar"><span>${l}</span><i style="width:${(e.prod[k] / tot * 100).toFixed(1)}%;background:${c}"></i><small>${num(e.prod[k] / 1000, 1)} GW</small></div>`).join('')}</div>`
      + `<div class="ustats">${uiStat(t('Consommation'), `${num(e.conso / 1000, 1)} GW`)}${uiStat(e.ech >= 0 ? t('Importations') : t('Exportations'), `${num(Math.abs(e.ech) / 1000, 1)} GW`)}</div>`
      + `<h2 class="wx-h">${t('Consommation sur 24 h')}</h2>${spark(e.hist, 'var(--primary)', v => `${num(v / 1000, 1)} GW`)}`
      + (s.ecowatt ? `<h2 class="wx-h">Ecowatt</h2><div class="obs-days src"${src('https://www.monecowatt.fr/')}>${s.ecowatt.map(([day, c]) => `<div class="${lvlClass(c >= 3 ? 3 : c === 2 ? 2 : 0)}"><small>${new Date(day + 'T12:00').toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric' })}</small><b>${c >= 3 ? t('Rouge') : c === 2 ? t('Orange') : t('Vert')}</b></div>`).join('')}</div>` : '')
      + `<p class="attrib">${t('RTE éCO2mix et Ecowatt · ODRE')}</p>`;
  } else if (d === 'carbu' && s.carbu) {
    const c = s.carbu, row = (label, x) => x ? `<h2 class="wx-h">${label} <small>${t('{n} stations', { n: x.n })}</small></h2><div class="ustats">${uiStat(t('Gazole en rupture'), t('{n} %', { n: Math.round(x.gz * 100) }))}${uiStat(t('Essence en rupture'), t('{n} %', { n: Math.round(x.ess * 100) }))}</div>`
      + (x.px && x.px.some(Boolean) ? `<div class="plist">${[t('Gazole'), 'E10', 'SP95', 'SP98'].map((l, i) => x.px[i] ? `<div class="prow fuel-px"><span>${fuelDot(l)}${carbuNom(l)}</span><b class="rv">${num(x.px[i], 3)} €</b></div>` : '').join('')}</div>` : '') : '';
    const hist = store.get('obsHist', []);
    h += row('France', c.fr) + row(t('Département {dep}', { dep: s.dep }), c.dep)
      + (hist.length > 1 ? `<h2 class="wx-h">${t('Gazole en rupture, relevés successifs')}</h2>${spark(hist.map(x => [x[0], x[2] != null ? x[2] : x[1]]), 'var(--v-3)', v => t('{n} %', { n: Math.round(v * 100) }), true)}` : '')
      // Essence : relevés enregistrés depuis la version 1.60 seulement.
      + (hist.filter(x => x[3] != null).length > 1 ? `<h2 class="wx-h">${t('Essence en rupture, relevés successifs')}</h2>${spark(hist.filter(x => x[3] != null).map(x => [x[0], x[4] != null ? x[4] : x[3]]), 'var(--v-2)', v => t('{n} %', { n: Math.round(v * 100) }), true)}` : '')
      + fuelObs()
      + `<div class="plist">${listRow({ title: t('Stations autour de moi'), href: '#/carburants', ic: 'fuel' })}</div>`
      + '<p class="attrib">prix-carburants.gouv.fr · ' + t('ministère de l\x27Économie') + '</p>';
  } else if (d === 'eau' && (s.vigieau || s.crues)) {
    if (s.vigieau) {
      const w = s.vigieau, dt = x => x ? new Date(x).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
      const lues = vigieauLues(w), usages = vigieauSansDouble(lues), groupe = w.entier || lues !== w.usages ? 'consignes' : '';
      // Une partie reste en français : dit une fois, à côté du titre.
      const reste = LANGUE === 'en' && usages.some(([n, txt]) => !alConnu('usages', n) || (txt && !(groupe && alConnu(groupe, txt))));
      h += `<h2 class="wx-h">${t('Restrictions d\'eau')}${reste ? ` <small>${t('Texte officiel en français')}</small>` : ''}</h2><div class="plist"><div class="prow src"${src(w.fichier || 'https://vigieau.gouv.fr/')}><span><b>${escapeHtml(t(w.label))}</b><small>${escapeHtml(w.zone)}${w.debut ? ` · ${t('du {debut} au {fin}', { debut: dt(w.debut), fin: dt(w.fin) })}` : ''}</small></span>${pill(w.lvl, t(w.label))}</div>
        ${usages.map(([n, txt]) => `<div class="prow src"${src(w.fichier || 'https://vigieau.gouv.fr/')}><span>${alNom('usages', n)}${txt ? LANGUE === 'en' ? alFixe(txt, groupe, 'obs-lignes') : `<small class="obs-lignes">${escapeHtml(txt)}</small>` : ''}</span></div>`).join('')}</div>`;
    }
    if (s.crues) {
      const cr = s.crues;
      h += `<h2 class="wx-h">${t('Vigilance crues à moins de 30 km')}</h2>${cr.near.length ? `<div class="plist">${cr.near.map(([n, l, dist, sup]) =>
        `<div class="prow src"${src(sup ? `https://www.vigicrues.gouv.fr/niv2-bassin.php?CdEntVigiCru=${sup}` : 'https://www.vigicrues.gouv.fr/')}><span><b>${escapeHtml(n)}</b><small>${fmtDist(dist)}</small></span>${pill(l, [t('Vert'), t('Jaune'), t('Orange'), t('Rouge')][l])}</div>`).join('')}</div>` : `<p class="empty">${t('Aucun tronçon surveillé')}</p>`}
        <div class="obs-days src"${src('https://www.vigicrues.gouv.fr/')}>${[t('Vert'), t('Jaune'), t('Orange'), t('Rouge')].map((c, i) => `<div class="lvl-${i}"><small>France</small><b>${cr.count[i]} ${c.toLowerCase()}</b></div>`).join('')}</div>`;
    }
    h += '<p class="attrib">VigiEau · Vigicrues</p>';
  } else if (d === 'meteo' && s.meteo) {
    const m = s.meteo, col = c => c ? [t('Vert'), t('Jaune'), t('Orange'), t('Rouge')][c - 1] : '—';
    h += vigiMap(m, s.dep) + `<div class="obs-days src"${src('https://vigilance.meteofrance.fr/fr')}>${[[t('Aujourd\x27hui'), m.dep], [t('Demain'), m.dep1], ['France', m.fra]].map(([l, c]) => `<div class="${lvlClass(c ? c - 1 : null)}"><small>${l}</small><b>${col(c)}</b></div>`).join('')}</div>`
      + (m.phen.length ? `<div class="plist">${m.phen.map(([n, c]) => `<div class="prow src"${src('https://vigilance.meteofrance.fr/fr')}><span><b>${t(n)}</b></span>${pill(c - 1, col(c))}</div>`).join('')}</div>` : '')
      + (m.text ? alTexte(m.text, '', 'p', 'obs-text') : '') + `<div class="plist">${listRow({ title: t('Prévisions météo'), href: '#/meteo', ic: 'meteo' })}</div>` + `<p class="attrib">${t('Météo-France · vigilance, archive data.gouv.fr')}</p>`;
  } else if (d === 'alim' && s.alim) {
    h += `<div class="plist">${s.alim.list.slice(0, 30).map(([ms, ref, brand, motif, cat, zone, url, lib]) => { const r = rappelTitre(ref, brand, cat, lib);
      return `<div class="prow src rappel"${src(url || 'https://rappel.conso.gouv.fr/')}><span><b>${alRappel(r)}</b>${LANGUE === 'en' && !r.nom && alMot('categories', cat) !== cat ? alFr(r.cat) : ''}
      ${r.reference ? `<small${LANGUE === 'en' ? ' lang="fr"' : ''}>${escapeHtml(r.reference)}</small>` : ''}<small>${[new Date(ms).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }), LANGUE === 'en' ? '' : motif].filter(Boolean).map(escapeHtml).join(' · ')}</small>
      ${LANGUE === 'en' && motif ? alTexte(motif, 'motifs') : ''}${zone ? `<small class="zone">${escapeHtml(zone.split('|').map(z => alMot('zones', z)).join(', '))}</small>` : ''}</span></div>`; }).join('')}</div><p class="attrib">RappelConso</p>`;
  } else {
    h += `<p class="empty">${t('Non disponible')}</p>`;
  }
  renderPage(dom[1], `<div class="notes obs-dom">${h}</div>`);
  dataRows();
  if (d === 'meteo') vigiBind();
  bindSources();
  alLance();
}
window.renderObservatoire = renderObservatoire; // page ouverte par app.js (TOOLS)
