// ----- Page Risques -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Téléchargement et résumé restent dans donnees.js : la synchronisation et le Plan familial s'en servent même sans ce module.
// Centrales nucléaires en activité et réacteur de l'ILL : positions OpenStreetMap (plant:source=nuclear), 5 novembre 2026.
const NUCLEAR = [
  ['Centrale de Belleville-sur-Loire', 47.5088, 2.8766], ['Centrale du Blayais', 45.2553, -0.6884], ['Centrale du Bugey', 45.7995, 5.2689],
  ['Centrale de Cattenom', 49.4171, 6.2197], ['Centrale de Chinon', 47.2283, 0.1715], ['Centrale de Chooz', 50.0908, 4.7924],
  ['Centrale de Civaux', 46.4535, 0.6523], ['Centrale de Cruas-Meysse', 44.6324, 4.7553], ['Centrale de Dampierre-en-Burly', 47.7333, 2.5173],
  ['Centrale de Flamanville', 49.5381, -1.8802], ['Centrale de Golfech', 44.1075, 0.8470], ['Centrale de Gravelines', 51.0153, 2.1376],
  ['Centrale de Nogent-sur-Seine', 48.5181, 3.5176], ['Centrale de Paluel', 49.8584, 0.6352], ['Centrale de Penly', 49.9756, 1.2179],
  ['Centrale de Saint-Alban', 45.4075, 4.7539], ['Centrale de Saint-Laurent-des-Eaux', 47.7196, 1.5812], ['Centrale du Tricastin', 44.3311, 4.7314],
  ['Réacteur de l\x27Institut Laue-Langevin (Grenoble)', 45.2061, 5.6928],
];
// Chaque risque de la commune mène à la partie du chapitre Crises qui dit quoi faire.
const RISK_CRISES = [
  [/inondation|crue|submersion|nappe|ruissellement/i, 'Inondation'], [/s[ée]isme/i, 'Séisme'],
  [/mouvement de terrain|effondrement|affaissement|glissement|[ée]boulement|chute de|tassement|argile|cavit/i, 'Mouvement de terrain'],
  [/feu de for/i, 'Feu de forêt'], [/temp[êe]te|atmosph|cyclone|foudre|gr[êe]le|neige|grand froid/i, 'Tempête'], [/canicule/i, 'Canicule'],
  [/radon/i, 'Radon'], [/nucl[ée]aire/i, 'Accident nucléaire'], [/barrage/i, 'Rupture de barrage'],
  [/industriel|effet |transport de marchandises|minier|engins de guerre/i, 'Accident industriel ou nuage toxique'],
];
const crisesHref = label => { const m = RISK_CRISES.find(([re]) => re.test(label)); return m ? `#/c/Crises?s=${encodeURIComponent(m[1])}` : ''; };
const RADON = { 1: t('Potentiel 1 sur 3 (faible)'), 2: t('Potentiel 2 sur 3 (faible, avec facteurs aggravants)'), 3: t('Potentiel 3 sur 3 (significatif)') };

const ICPE_REGIME = { 'Autorisation': t('surveillance renforcée'), 'Enregistrement': t('surveillance courante'), 'Déclaration': t('surveillance simple') };
const ICPE_GROUPES = [['usines', t('Usines')], ['elevages', t('Élevages')], ['carrieres', t('Carrières')], ['eoliennes', t('Éoliennes')], ['autres', t('Autres sites')]];
const icpeGroupe = x => /Élevage/.test(x.type) ? 'elevages' : /Carrière/.test(x.type) ? 'carrieres' : /Éoliennes/.test(x.type) ? 'eoliennes' : /Industrie/.test(x.type) ? 'usines' : 'autres';
function renderRisques() {
  dataToast('risques', t('Proximité ≠ exposition au danger'));
  dataPts = [];
  const s = store.get('risk', null);
  const from = lastFix || (s ? { lat: s.lat, lon: s.lon, center: true } : null);
  const km = store.get('riskR', 10), R = km * 1000;
  let html = dataButton('risques', s, t('Télécharger les risques autour de moi'));
  if (s && from) {
    const near = list => list.map(x => ({ ...x, d: distM(from, x) })).sort((a, b) => a.d - b.d);
    const icpe = near(s.icpe.map(([name, regime, sev, lat, lon, commune, type, etat]) => ({ name: name === 'Installation classée' ? t(name) : icpeNom(name), regime, sev, lat, lon, commune, type, etat })));
    const inR = icpe.filter(x => x.d <= R);
    const sevH = inR.filter(x => x.sev === 'H'), sevB = inR.filter(x => x.sev === 'B'), other = inR.filter(x => !x.sev);
    const sub = x => [x.commune ? x.commune.charAt(0) + x.commune.slice(1).toLowerCase() : '', ICPE_REGIME[x.regime] || '', /fin/i.test(x.etat) ? t('en fin d\x27exploitation') : ''].filter(Boolean).join(' · ');
    const rows = (list, max, fn = sub) => `<div class="plist">${list.slice(0, max).map(x => dataRow(x, from, fn(x))).join('')}</div>`;
    const danger = (title, list) => `<h2 class="wx-h">${title} <small>${list.length || t('aucun')}</small></h2>${list.length ? rows(list, 50) : ''}`;
    const groupes = ICPE_GROUPES.map(([k, l]) => [k, l, other.filter(x => icpeGroupe(x) === k)]).filter(([, , list]) => list.length)
      .map(([k, l, list]) => groupFold('risk:' + k, `${l} <small>${list.length}</small>`, rows(list, 100))).join('');
    const block = (title, list, max, fn = sub) => list.length ? `<h2 class="wx-h">${title} <small>${list.length}</small></h2><div class="plist">${list.slice(0, max).map(x => dataRow(x, from, fn(x))).join('')}</div>` : '';
    const parents = s.risques.filter(([n]) => n.length === 2);
    const kids = n => s.risques.filter(([c]) => c.length > 2 && c.startsWith(n)).map(([, l]) => l);
    // label et detail en français : ils choisissent l'icône et le lien. En anglais : en, détail affiché, puis fr, l'original de ce qui est traduit.
    const rrow = (label, detail, en = detail, fr = '') => {
      const h = crisesHref(label + ' ' + detail);
      return `<${h ? `a href="${h}"` : 'div'} class="prow">${pic(/inond|submersion/i.test(label) ? 'drop' : /feu|incendie/i.test(label) ? 'fire' : /industri|nucl/i.test(label) ? 'bolt' : /transport/i.test(label) ? 'l-truck' : /barrage/i.test(label) ? 'l-barrage' : /radon/i.test(label) ? 'l-flask' : /argile|mouvement|cavit|terrain/i.test(label) ? 'l-landscape' : 'risk')}<span>${alNom('risques', label)}${en ? `<small>${escapeHtml(en)}</small>` : ''}${en !== detail && fr ? alFr(fr) : ''}</span>${h ? `<i class="chev" aria-hidden="true">${CHEV}</i>` : ''}</${h ? 'a' : 'div'}>`;
    };
    // Zone sismique, potentiel radon et territoire à risque d'inondation complètent la ligne du risque recensé.
    const extra = {
      'Séisme': s.sismique ? t('Zone {zone}', { zone: s.sismique.replace(/^(\d)\s*-\s*(.*)$/, (x, n, mot) => `${n} – ${alMot('sismique', mot)}`).replace(/\s*-\s*/, ' – ').toLowerCase() }) : '',
      'Radon': s.radon ? RADON[s.radon] || s.radon : '',
      'Inondation': s.tri.map(nom => t('Territoire à risque important : {nom}', { nom })).join(', '),
    };
    const used = new Set();
    const detail = (l, k) => { const x = extra[l]; if (x) used.add(l); const d = [x, k].filter(Boolean).join(' · '); return d.charAt(0).toUpperCase() + d.slice(1); };
    const commune = [
      ...parents.map(([n, l]) => rrow(l, detail(l, kids(n).join(', ')), detail(l, kids(n).map(k => alMot('risques', k)).join(', ')), kids(n).join(', '))),
      ...Object.entries(extra).filter(([l, x]) => x && !used.has(l)).map(([l, x]) => rrow(l, x)),
      s.rga ? rrow('Retrait-gonflement des argiles', s.rga, alMot('argiles', s.rga), s.rga) : '',
    ].filter(Boolean);
    const nuc = near(NUCLEAR.map(([nom, lat, lon]) => ({ name: LANGUE === 'en' ? nom.replace(/^Centrale d[eu] (.*)/, '$1 nuclear power plant') : nom, lat, lon })));
    const nucShow = nuc.filter(x => x.d <= 100000).length ? nuc.filter(x => x.d <= 100000) : nuc.slice(0, 1);
    const sol = near(s.sis.map(([name, lat, lon, commune]) => ({ name: name === 'Sol pollué' ? t(name) : name, lat, lon, commune }))).filter(x => x.d <= Math.min(R, 5000));
    const mvt = near(s.mvt.map(([type, lieu, lat, lon, date]) => ({ name: alMot('mouvements', type), fr: type, lieu, lat, lon, date }))).filter(x => x.d <= Math.min(R, 5000));
    const mapPts = [...sevH, ...sevB, ...other.slice(0, 100), ...nucShow].map(x => ({ ...x, desc: x.sev ? x.sev === 'H' ? t('Danger majeur (SEVESO seuil haut)') : t('Danger important (SEVESO seuil bas)') : ICPE_REGIME[x.regime] || '' }));
    html += `<p class="attrib">Géorisques · ${escapeHtml(s.commune || '')} · ${dataWhen(s.at)}${from.center ? ` · ${t('distances depuis le point téléchargé')}` : ''}</p>`
      + radiusChips('riskR', [5, 10, 20], km)
      + (commune.length ? `<h2 class="wx-h">${s.commune ? t('Commune de {nom}', { nom: escapeHtml(s.commune.charAt(0) + s.commune.slice(1).toLowerCase()) }) : t('Commune')}</h2><div class="plist">${commune.join('')}</div>` : '')
      + `<h2 class="wx-h">${t('Nucléaire')}</h2><div class="plist">${nucShow.map(x => dataRow(x, from, '')).join('')}</div>`
      + danger(t('Danger majeur'), sevH) + danger(t('Danger important'), sevB) + groupes
      + block(t('Sols pollués'), sol, 30, x => x.commune) + block(t('Mouvements de terrain'), mvt, 30, x => [x.fr !== x.name && x.fr, x.lieu, x.date].filter(Boolean).join(' · '))
      + (!inR.length ? `<p class="empty">${t('Aucune installation classée à moins de {km} km', { km })}</p>` : '')
      + dataComaps('Risques', mapPts);
    renderPage(t('Risques'), `<div class="notes">${html}</div>`);
    radiusBind('riskR');
    dataComapsBind('Risques', mapPts);
  } else {
    renderPage(t('Risques'), `<div class="notes">${html}</div>`);
  }
  dataRows();
  dataBind(risqDownload);
  mapFix(() => { if (location.hash.startsWith('#/risques')) renderRisques(); });
}
window.renderRisques = renderRisques; // page ouverte par app.js (TOOLS)
