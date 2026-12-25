// ----- Mesure A → B -----
// Chaque point est la moyenne des positions GPS reçues pendant 10 secondes, pondérée par leur précision.
let measure = { a: null, b: null };
function renderMeasure() {
  const show = p => p ? `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)} · ± ${Math.round(p.acc)} m` : '—';
  renderPage(t('Mesure'), `<div class="tool measure">
    <div class="mpt"><b>A</b><span id="ma">${show(measure.a)}</span><button class="btn${measure.a ? '' : ' solid'}" id="mA">${measure.a ? t('Refaire A') : t('Valider A')}</button></div>
    <div class="mpt"><b>B</b><span id="mb">${show(measure.b)}</span><button class="btn${measure.a && !measure.b ? ' solid' : ''}" id="mB"${measure.a ? '' : ' disabled'}>${measure.b ? t('Refaire B') : t('Valider B')}</button></div>
    <div class="mprog" id="mprog" hidden><i id="mbar"></i></div>
    <p class="hdg"><b id="mdist">—</b></p><p class="hsub" id="minfo"></p>
    <div class="actions" id="msave" hidden><button class="btn" id="msA">${t('Enregistrer A')}</button><button class="btn" id="msB">${t('Enregistrer B')}</button></div>
    <button class="btn" id="mreset">Effacer</button></div>`);
  let sampling = null, lastT = 0, cur = null;
  const result = () => {
    const a = measure.a, b = measure.b || cur;
    if (!a || !b) { $('#mdist').textContent = a ? t('Marchez vers B') : '—'; $('#minfo').textContent = ''; return; }
    const d = distM(a, b), err = Math.sqrt(a.acc ** 2 + (b.acc || 0) ** 2);
    $('#mdist').textContent = `${fmtDist(d)}${measure.b ? ` ± ${Math.round(err)} m` : ''}`;
    const dz = a.pr != null && b.pr != null ? baroAlt(b.pr) - baroAlt(a.pr) : (a.alt != null && b.alt != null ? b.alt - a.alt : null);
    $('#minfo').textContent = `${t('Direction {n}° {dir}', { n: Math.round(bearing(a, b)), dir: DIRS[Math.round(bearing(a, b) / 22.5) % 16] })}${dz != null ? ` · ${t('hauteur {h} m', { h: `${dz >= 0 ? '+' : '−'}${Math.abs(Math.round(dz))}` })}` : ''}${measure.b ? '' : ` · ${t('en direct')}`}`;
  };
  const sample = which => {
    sampling = { which, pts: [], until: Date.now() + 10000 };
    $('#mprog').hidden = false;
  };
  onFix = s => {
    if (s.lat == null) { if (!measure.a) $('#mdist').textContent = s.perm === false ? t('Position non autorisée') : t('Recherche GPS…'); return; }
    cur = { lat: s.lat, lon: s.lon, acc: s.acc || 20, alt: s.alt, pr: s.pr };
    if (sampling && s.t !== lastT) {
      lastT = s.t;
      sampling.pts.push(cur);
      const left = sampling.until - Date.now();
      $('#mbar').style.width = `${Math.min(100, 100 - left / 100)}%`;
      if (left <= 0 && sampling.pts.length) {
        const ps = sampling.pts, w = ps.map(p => 1 / p.acc ** 2), W = w.reduce((x, y) => x + y, 0);
        const avg = k => ps.reduce((x, p, i) => x + p[k] * w[i], 0) / W;
        const alts = ps.filter(p => p.alt != null), prs = ps.filter(p => p.pr != null);
        measure[sampling.which] = { lat: avg('lat'), lon: avg('lon'), acc: Math.sqrt(ps.length / W),
          alt: alts.length ? alts.reduce((x, p) => x + p.alt, 0) / alts.length : null, pr: prs.length ? prs.reduce((x, p) => x + p.pr, 0) / prs.length : null };
        sampling = null;
        renderMeasure();
        return;
      }
    }
    result();
  };
  $('#mA').onclick = () => { measure = { a: null, b: null }; $('#ma').textContent = t('Mesure en cours…'); sample('a'); };
  $('#mB').onclick = () => { measure.b = null; $('#mb').textContent = t('Mesure en cours…'); sample('b'); };
  $('#mreset').onclick = () => { measure = { a: null, b: null }; renderMeasure(); };
  if (measure.a && measure.b) {
    $('#msave').hidden = false;
    const save = (p, n) => { store.set('points', [{ id: Date.now().toString(36), name: t('{nom} · mesure du {date}', { nom: n, date: new Date().toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }) }), lat: p.lat, lon: p.lon, addr: '' }, ...points()]); };
    $('#msA').onclick = () => { save(measure.a, t('Point A')); $('#msA').textContent = t('A enregistré'); $('#msA').disabled = true; };
    $('#msB').onclick = () => { save(measure.b, t('Point B')); $('#msB').textContent = t('B enregistré'); $('#msB').disabled = true; };
  }
  result();
  if (window.Offline) Offline.start();
}

// ----- Partager l'application -----
const SHARE_URL = 'https://github.com/technomade-pro/offline-public/releases/latest/download/offline.apk';
function renderShare() {
  renderPage(t('Partager l\'application'), `<div class="tool share">
    <img class="qr" src="img/qr-offline.svg" alt="${t('QR code du téléchargement d\'Offline')}">
    <p class="share-url">${SHARE_URL}</p>
    <div class="actions"><button class="btn solid" id="slink">${t('Lien par SMS, e-mail ou messagerie')}</button><button class="btn" id="sapk">${t('Application par Bluetooth ou Quick Share')}</button></div></div>`);
  $('#slink').onclick = () => { if (window.Device) Device.shareText(t('Offline, encyclopédie de survie hors ligne : {lien}', { lien: SHARE_URL })); };
  $('#sapk').onclick = () => { if (window.Device) Device.shareApk(); };
}

// ----- Calculatrice -----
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

// ----- Radio -----
// Stations « ici » (Radio France) par département, d'après la zone de service indiquée dans la fiche
// Wikipédia de chaque station (sources/Radio.md). « * » : la station n'y est reçue qu'en partie.
const DEPTS = [['01','Ain'],['02','Aisne'],['03','Allier'],['04','Alpes-de-Haute-Provence'],['05','Hautes-Alpes'],['06','Alpes-Maritimes'],['07','Ardèche'],['08','Ardennes'],['09','Ariège'],['10','Aube'],['11','Aude'],['12','Aveyron'],['13','Bouches-du-Rhône'],['14','Calvados'],['15','Cantal'],['16','Charente'],['17','Charente-Maritime'],['18','Cher'],['19','Corrèze'],['2A','Corse-du-Sud'],['2B','Haute-Corse'],['21','Côte-d\'Or'],['22','Côtes-d\'Armor'],['23','Creuse'],['24','Dordogne'],['25','Doubs'],['26','Drôme'],['27','Eure'],['28','Eure-et-Loir'],['29','Finistère'],['30','Gard'],['31','Haute-Garonne'],['32','Gers'],['33','Gironde'],['34','Hérault'],['35','Ille-et-Vilaine'],['36','Indre'],['37','Indre-et-Loire'],['38','Isère'],['39','Jura'],['40','Landes'],['41','Loir-et-Cher'],['42','Loire'],['43','Haute-Loire'],['44','Loire-Atlantique'],['45','Loiret'],['46','Lot'],['47','Lot-et-Garonne'],['48','Lozère'],['49','Maine-et-Loire'],['50','Manche'],['51','Marne'],['52','Haute-Marne'],['53','Mayenne'],['54','Meurthe-et-Moselle'],['55','Meuse'],['56','Morbihan'],['57','Moselle'],['58','Nièvre'],['59','Nord'],['60','Oise'],['61','Orne'],['62','Pas-de-Calais'],['63','Puy-de-Dôme'],['64','Pyrénées-Atlantiques'],['65','Hautes-Pyrénées'],['66','Pyrénées-Orientales'],['67','Bas-Rhin'],['68','Haut-Rhin'],['69','Rhône'],['70','Haute-Saône'],['71','Saône-et-Loire'],['72','Sarthe'],['73','Savoie'],['74','Haute-Savoie'],['75','Paris'],['76','Seine-Maritime'],['77','Seine-et-Marne'],['78','Yvelines'],['79','Deux-Sèvres'],['80','Somme'],['81','Tarn'],['82','Tarn-et-Garonne'],['83','Var'],['84','Vaucluse'],['85','Vendée'],['86','Vienne'],['87','Haute-Vienne'],['88','Vosges'],['89','Yonne'],['90','Territoire de Belfort'],['91','Essonne'],['92','Hauts-de-Seine'],['93','Seine-Saint-Denis'],['94','Val-de-Marne'],['95','Val-d\'Oise']];
const ICI = {
  '01': ['Pays de Savoie'], '02': ['Picardie'], '03': ['Pays d\'Auvergne'], '04': ['Provence*'], '05': ['Provence*'],
  '06': ['Azur'], '07': ['Drôme Ardèche'], '08': ['Champagne-Ardenne'], '09': ['Roussillon*'], '10': ['Champagne-Ardenne*'],
  '11': ['Roussillon*', 'Hérault*'], '12': ['Hérault*'], '13': ['Provence'], '14': ['Normandie (Calvados - Orne)'], '15': ['Pays d\'Auvergne'],
  '16': ['La Rochelle'], '17': ['La Rochelle'], '18': ['Berry'], '19': ['Limousin'], '2A': ['RCFM'], '2B': ['RCFM'],
  '21': ['Bourgogne'], '22': ['Armorique', 'Breizh Izel*'], '23': ['Creuse'], '24': ['Périgord'], '25': ['Besançon', 'Belfort-Montbéliard'],
  '26': ['Drôme Ardèche'], '27': ['Normandie (Seine-Maritime - Eure)'], '28': ['Orléans'], '29': ['Breizh Izel'], '30': ['Gard Lozère'],
  '31': ['Occitanie'], '33': ['Gironde'], '34': ['Hérault'], '35': ['Armorique'], '36': ['Berry'], '37': ['Touraine'], '38': ['Isère'],
  '39': ['Besançon*'], '40': ['Gascogne', 'Pays basque*'], '41': ['Orléans'], '42': ['Saint-Étienne Loire'], '43': ['Pays d\'Auvergne*', 'Gard Lozère*'],
  '44': ['Loire Océan'], '45': ['Orléans'], '47': ['Périgord'], '48': ['Gard Lozère'], '49': ['Loire Océan'], '50': ['Cotentin'],
  '51': ['Champagne-Ardenne'], '52': ['Champagne-Ardenne*'], '53': ['Mayenne'], '54': ['Lorraine (Meurthe-et-Moselle et Vosges)'],
  '56': ['Armorique', 'Breizh Izel*'], '57': ['Lorraine (Moselle et Pays Haut)'], '58': ['Auxerre*'], '59': ['Nord'], '60': ['Picardie*'],
  '61': ['Normandie (Calvados - Orne)'], '62': ['Nord', 'Picardie*'], '63': ['Pays d\'Auvergne'], '64': ['Pays basque', 'Béarn Bigorre'],
  '65': ['Béarn Bigorre'], '66': ['Roussillon'], '67': ['Alsace'], '68': ['Alsace'], '69': ['Isère*', 'Pays de Savoie*'], '70': ['Besançon', 'Belfort-Montbéliard'],
  '71': ['Bourgogne*'], '72': ['Maine'], '73': ['Pays de Savoie'], '74': ['Pays de Savoie'], '75': ['Paris Île-de-France'], '76': ['Normandie (Seine-Maritime - Eure)'],
  '77': ['Paris Île-de-France'], '78': ['Paris Île-de-France'], '79': ['Poitou'], '80': ['Picardie'], '81': ['Hérault*'], '83': ['Provence'], '84': ['Vaucluse'],
  '85': ['Loire Océan', 'Poitou*'], '86': ['Poitou'], '87': ['Limousin'], '88': ['Lorraine (Meurthe-et-Moselle et Vosges)'], '89': ['Auxerre'],
  '90': ['Belfort-Montbéliard'], '91': ['Paris Île-de-France'], '92': ['Paris Île-de-France'], '93': ['Paris Île-de-France'], '94': ['Paris Île-de-France'], '95': ['Paris Île-de-France'],
};
// Fréquences FM des stations ici, reçues à la préfecture de chaque département (ou à une autre ville du département
// quand l'Arcom ne publie pas la préfecture), d'après l'outil officiel « Ma Radio FM et DAB+ » de l'Arcom, relevé du
// 11 novembre 2026 (sources/Radio.md). v : ville ; s : stations de ICI ; a : autres stations ici reçues dans la ville.
// Réception « Bonne » d'abord, puis « Risque de brouillage ». La fréquence change d'une vallée à l'autre : indicatif.
const ICI_FM = {"10":{"v":"Troyes","s":{"Champagne-Ardenne":["100.8"]},"a":{"ici Bourgogne":["87.8"]}},"11":{"v":"Carcassonne","a":{"ici Occitanie":["103.8"]}},"13":{"v":"Marseille","s":{"Provence":["103.6"]}},"14":{"v":"Caen","s":{"Normandie (Calvados - Orne)":["102.6"]}},"15":{"v":"Saint-Flour","s":{"Pays d'Auvergne":["100.1"]}},"16":{"v":"Angoulême","s":{"La Rochelle":["103.9","101.5"]},"a":{"ici Limousin":["103.5"],"ici Périgord":["91.7"]}},"17":{"v":"La Rochelle","s":{"La Rochelle":["98.2"]}},"18":{"v":"Bourges","s":{"Berry":["103.2"]},"a":{"ici Pays d'Auvergne":["102.5"]}},"19":{"v":"Tulle","s":{"Limousin":["103.2","101.1"]}},"21":{"v":"Dijon","s":{"Bourgogne":["103.7","98.3"]},"a":{"ici Besançon":["102.8"]}},"22":{"v":"Saint-Brieuc","s":{"Armorique":["103.1","104.5","105.0"]}},"23":{"v":"Guéret","s":{"Creuse":["94.3"]},"a":{"ici Berry":["93.5"]}},"24":{"v":"Périgueux","s":{"Périgord":["91.7","99.3"]},"a":{"ici Limousin":["103.5"]}},"25":{"v":"Besançon","s":{"Besançon":["102.8"]}},"27":{"v":"Évreux","s":{"Normandie (Seine-Maritime - Eure)":["100.1","89.5"]}},"28":{"v":"Chartres","a":{"ici Paris Île-de-France":["91.9"]}},"29":{"v":"Quimper","s":{"Breizh Izel":["93.0","98.6"]}},"30":{"v":"Nîmes","s":{"Gard Lozère":["90.2"]},"a":{"ici Provence":["103.6"],"ici Vaucluse":["100.4"]}},"31":{"v":"Toulouse","s":{"Occitanie":["91.8"]}},"33":{"v":"Bordeaux","s":{"Gironde":["100.1"]}},"34":{"v":"Montpellier","s":{"Hérault":["101.1","100.6"]}},"35":{"v":"Rennes","s":{"Armorique":["103.1"]}},"36":{"v":"Châteauroux","s":{"Berry":["95.2","93.5"]}},"37":{"v":"Tours","s":{"Touraine":["105.0","98.7"]}},"38":{"v":"Grenoble","s":{"Isère":["102.8","98.2"]}},"39":{"v":"Lons-le-Saunier","s":{"Besançon":["103.0"]}},"40":{"v":"Mont-de-Marsan","s":{"Gascogne":["98.8"]}},"41":{"v":"Blois","s":{"Orléans":["93.9"]},"a":{"ici Touraine":["105.0"]}},"42":{"v":"Saint-Étienne","s":{"Saint-Étienne Loire":["97.1"]}},"43":{"v":"Le Puy-en-Velay","a":{"ici Saint-Étienne Loire":["101.1"]}},"44":{"v":"Nantes","s":{"Loire Océan":["101.8"]}},"45":{"v":"Orléans","s":{"Orléans":["100.9"]},"a":{"ici Touraine":["105.0"]}},"47":{"v":"Agen","a":{"ici Gironde":["99.8"],"ici Occitanie":["99.4"]}},"49":{"v":"Angers","s":{"Loire Océan":["88.5"]}},"50":{"v":"Saint-Lô","s":{"Cotentin":["98.6"]}},"51":{"v":"Châlons-en-Champagne","s":{"Champagne-Ardenne":["94.8"]}},"54":{"v":"Nancy","s":{"Lorraine (Meurthe-et-Moselle et Vosges)":["90.3"]},"a":{"ici Sud Lorraine":["100.5"]}},"56":{"v":"Vannes","s":{"Armorique":["101.3"]}},"57":{"v":"Metz","s":{"Lorraine (Moselle et Pays Haut)":["98.5"]}},"58":{"v":"Nevers","s":{"Auxerre":["104.0"]},"a":{"ici Berry":["103.2"],"ici Bourgogne":["94.1"]}},"59":{"v":"Lille","s":{"Nord":["94.7","87.8"]}},"60":{"v":"Beauvais","s":{"Picardie":["106.8"]}},"61":{"v":"Alençon","s":{"Normandie (Calvados - Orne)":["101.8"]},"a":{"ici Mayenne":["96.6"]}},"62":{"v":"Arras","s":{"Nord":["94.7"]}},"63":{"v":"Clermont-Ferrand","s":{"Pays d'Auvergne":["102.5","102.0"]}},"64":{"v":"Pau","s":{"Béarn Bigorre":["102.5"]}},"65":{"v":"Tarbes","s":{"Béarn Bigorre":["104.8"]}},"66":{"v":"Perpignan","s":{"Roussillon":["101.6","98.0"]}},"67":{"v":"Strasbourg","s":{"Alsace":["101.4"]}},"68":{"v":"Colmar","s":{"Alsace":["102.6"]}},"69":{"v":"Lyon","s":{"Isère":["101.8"]}},"70":{"v":"Vesoul","s":{"Besançon":["101.4","99.4"]}},"72":{"v":"Le Mans","s":{"Maine":["96.0"]}},"73":{"v":"Chambéry","s":{"Pays de Savoie":["103.9"]},"a":{"ici Isère":["99.1"]}},"74":{"v":"Annecy","s":{"Pays de Savoie":["95.2","103.7","106.1","103.9"]}},"75":{"v":"Paris","s":{"Paris Île-de-France":["107.1"]}},"76":{"v":"Rouen","s":{"Normandie (Seine-Maritime - Eure)":["100.1"]}},"77":{"v":"Melun","s":{"Paris Île-de-France":["92.7"]}},"78":{"v":"Versailles","s":{"Paris Île-de-France":["107.1"]}},"79":{"v":"Niort","s":{"Poitou":["101.0","106.4"]}},"80":{"v":"Amiens","s":{"Picardie":["100.2","100.6"]},"a":{"ici Nord":["94.7"]}},"81":{"v":"Albi","a":{"ici Occitanie":["103.7"]}},"83":{"v":"Toulon","s":{"Provence":["102.9","102.5"]}},"84":{"v":"Avignon","s":{"Vaucluse":["100.4","98.8"]},"a":{"ici Provence":["103.6"]}},"85":{"v":"La Roche-sur-Yon","s":{"Loire Océan":["101.8","93.2"]}},"86":{"v":"Poitiers","s":{"Poitou":["87.6","106.4"]}},"87":{"v":"Limoges","s":{"Limousin":["103.5"]},"a":{"ici Creuse":["94.3"],"ici Périgord":["91.7"]}},"88":{"v":"Épinal","a":{"ici Sud Lorraine":["100.0"]}},"89":{"v":"Auxerre","s":{"Auxerre":["101.3","103.5"]}},"90":{"v":"Belfort","s":{"Belfort-Montbéliard":["106.8"]}},"91":{"v":"Athis-Mons","s":{"Paris Île-de-France":["107.1"]}},"92":{"v":"Nanterre","s":{"Paris Île-de-France":["107.1"]}},"93":{"v":"Bobigny","s":{"Paris Île-de-France":["107.1"]}},"94":{"v":"Créteil","s":{"Paris Île-de-France":["107.1"]}},"95":{"v":"Cergy","s":{"Paris Île-de-France":["107.1"]}},"05":{"v":"Gap","s":{"Provence":["101.8"]}},"06":{"v":"Nice","s":{"Azur":["103.8","100.7"]}},"07":{"v":"Tournon-sur-Rhône","s":{"Drôme Ardèche":["87.9"]}},"08":{"v":"Charleville-Mézières","s":{"Champagne-Ardenne":["100.9"]}},"2A":{"v":"Ajaccio","s":{"RCFM":["97.0","100.5"]}},"2B":{"v":"Bastia","s":{"RCFM":["88.2","101.7"]}}};
const pims = () => store.get('pims', {});
const setPims = (k, v) => store.set('pims', { ...pims(), [k]: v });
function stationsFor(dep) {
  const fm = ICI_FM[dep] || {};
  return (ICI[dep] || []).map(s => ({ name: 'ici ' + s.replace('*', ''), part: s.endsWith('*'), fm: (fm.s || {})[s.replace('*', '')] || [] }));
}
const fmtMhz = f => f.replace('.', DECIMALE);
// Fréquence principale d'un département (première de la station dédiée à la ville de référence), pour le Plan familial.
const mainFreq = dep => { const s = stationsFor(dep).find(x => x.fm.length); return s ? `${fmtMhz(s.fm[0])} MHz` : ''; };
function renderRadio() {
  const p = pims();
  const dep = p.dep || '';
  const st = stationsFor(dep);
  renderPage(t('Radio'), `<div class="notes">
    <select id="rdep" class="wide-select" aria-label="${t('Département')}"><option value="">${t('Département')}</option>${DEPTS.map(([c, n]) =>
      `<option value="${c}"${c === dep ? ' selected' : ''}>${c} · ${n}</option>`).join('')}</select>
    ${dep ? `<div class="plist">${st.length ? st.map(s => `<div class="app"><div><b>${s.name}</b>${s.fm.length
        ? `<span class="rfm">${s.fm.map(f => `${fmtMhz(f)} MHz`).join(' · ')}</span><span>${t('à {ville}', { ville: escapeHtml(ICI_FM[dep].v) })}</span>` : ''}${s.part ? `<span>${t('Reçue dans une partie du département')}</span>` : ''}</div></div>`).join('')
      : `<div class="app"><div><b>${t('Pas de station ici dédiée')}</b><span>${t('Station d\'un département voisin, France Inter ou franceinfo')}</span></div></div>`}</div>` : ''}
    ${dep && ICI_FM[dep] && Object.keys(ICI_FM[dep].a || {}).length ? `<h2 class="wx-h">${t('Aussi reçue à {ville}', { ville: escapeHtml(ICI_FM[dep].v) })}</h2><div class="plist">${Object.entries(ICI_FM[dep].a).map(([n, fs]) =>
      `<div class="app"><div><b>${escapeHtml(n)}</b><span class="rfm">${fs.map(f => `${fmtMhz(f)} MHz`).join(' · ')}</span></div></div>`).join('')}</div>` : ''}
    <label class="field"><span>${t('Fréquence notée')}</span><input id="rfreq" inputmode="decimal" placeholder="${escapeHtml(mainFreq(dep) || t('ex. 98,7 MHz'))}" value="${escapeHtml(p.freq || '')}"></label>
    <div class="actions"><button class="btn solid" id="rfm">${t('Radio FM du téléphone')}</button>
      <a class="btn" href="https://www.radiofrance.com/frequences" id="rweb">${t('Fréquences en ligne')}</a></div>
    <p class="wx-err" id="rnofm" hidden>${t('Pas de radio FM sur ce téléphone')}</p>
  </div>`);
  $('#rdep').onchange = () => { setPims('dep', $('#rdep').value); renderRadio(); };
  $('#rfreq').oninput = () => setPims('freq', $('#rfreq').value);
  $('#rfm').onclick = () => { const ok = window.Device && Device.openFm(); $('#rnofm').hidden = !!ok; };
  $('#rweb').onclick = e => { e.preventDefault(); if (window.Device) Device.openUrl('https://www.radiofrance.com/frequences'); };
}

// Plan familial de mise en sûreté et kit d'urgence : pfms.js (2.51).

// ----- Sauvegarde -----
// Fichier JSON (Sauvegarde.java) : données de la page sans les données téléchargées (elles se retéléchargent),
// historique des pas et traces. Automatique à l'ouverture et à la fermeture d'Offline, dans le dossier choisi,
// quand les données ont changé.
const BACKUP_SKIP = /^(res|obs|risk|riskR|ant|annoncesTest|histTest|stockEnCours|carbuNear|scroll|autoRefreshAt|placesAuto|syncOk|backupSig|sauvegardeAuto|avisBrouillon|wxc_.*|dem_.*|alTrad|demTried_.*)$/;
function backupLocal() {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!BACKUP_SKIP.test(k)) o[k] = localStorage.getItem(k); }
  return JSON.stringify(o);
}
// Nouveau fichier seulement si les données saisies ont changé, et jamais quand Offline est vide
// (juste après une réinstallation : une sauvegarde vide ne doit pas s'ajouter aux bonnes).
const BACKUP_USER = ['notes', 'todos', 'events', 'points', 'pims', 'pfms', 'kit', 'favs', 'pedoSess', 'tasks', 'stock', 'stockBase'];
// Interrupteur (2.59) : actif par défaut dès qu'un dossier est choisi et accessible. Le choix reste sur ce téléphone
// (BACKUP_SKIP) : importer une sauvegarde ne le change pas. Couper ne touche ni au dossier ni aux fichiers.
const backupOn = () => !!(window.Sauvegarde && Sauvegarde.folder()) && store.get('sauvegardeAuto', true) !== false;
const backupSub = () => { const dir = window.Sauvegarde ? Sauvegarde.folder() : ''; return !dir ? t('Aucun dossier choisi') : backupOn() ? dir : `${t('Coupée')} · ${dir}`; };
function backupWire(b, maj) {
  b.onclick = () => {
    if (backupOn()) return uiConfirm(t('Couper la sauvegarde automatique ?'), t('Aucune nouvelle copie ne sera faite. Les sauvegardes déjà enregistrées sont gardées.'), t('Couper'), () => { store.set('sauvegardeAuto', false); maj(); });
    localStorage.removeItem('sauvegardeAuto');
    if (!window.Sauvegarde) return;
    // Sans dossier, ou accès perdu : l'interrupteur ne s'allume qu'au retour du choix (onBackup, folder:1).
    if (!Sauvegarde.folder()) return Sauvegarde.chooseFolder();
    store.set('backupSig', null);
    backupAuto();
    maj();
  };
}
function backupAuto() {
  if (!backupOn()) return;
  try {
    const traces = window.Track ? Track.list() : '[]';
    const user = BACKUP_USER.map(k => localStorage.getItem(k) || '');
    if (traces === '[]' && user.every(v => !v || v === '[]' || v === '{}')) return;
    const { lastList, ...pedo } = store.get('pedo', {});
    const sig = JSON.stringify([user, traces, pedo, localStorage.getItem('cities'), localStorage.getItem('home')]);
    let h = 0;
    for (let i = 0; i < sig.length; i++) h = (h * 31 + sig.charCodeAt(i)) | 0;
    if (h === store.get('backupSig', null)) return;
    store.set('backupSig', h);
    Sauvegarde.auto(backupLocal());
  } catch (e) { console.error(e); }
}
function renderBackup() {
  const dir = window.Sauvegarde ? Sauvegarde.folder() : '', last = window.Sauvegarde ? Sauvegarde.last() : 0;
  renderPage(t('Sauvegarde'), `<div class="notes">
    <div class="actions"><button class="btn solid" id="bkexp">${t('Exporter mes données')}</button><button class="btn" id="bkimp">${t('Importer une sauvegarde')}</button></div>
    <div id="bkload"></div>
    <h2 class="wx-h">${t('Sauvegarde automatique')}</h2>
    <div class="plist">${switchRow({ title: t('Sauvegarde automatique'), sub: dir && !backupOn() ? t('Coupée') : '', ic: 'backup', on: backupOn(), id: 'bkauto' })}
      <button class="prow" id="bkdir">${pic('folder')}<span>${dir ? escapeHtml(dir) : t('Choisir un dossier')}${dir && last ? `<small>${pedoWhen(last)}</small>` : ''}</span><i class="chev" aria-hidden="true">${CHEV}</i></button></div></div>`);
  $('#bkexp').onclick = () => { if (window.Sauvegarde) Sauvegarde.export(backupLocal()); };
  $('#bkimp').onclick = () => { if (window.Sauvegarde) Sauvegarde.pick(); };
  backupWire($('#bkauto'), renderBackup);
  $('#bkdir').onclick = () => { if (window.Sauvegarde) Sauvegarde.chooseFolder(); };
}
// Parties d'une sauvegarde, cochées à l'import : clés de la page, plus traces et historique des pas (Android).
// « Réglages et le reste » : toutes les autres clés.
const BACKUP_PARTS = [['Notes', ['notes']], ['Tâches', ['todos']], ['Calendrier', ['events']], ['Points', ['points']], ['Traces', [], 'traces'],
  ['Podomètre', ['pedoSess', 'pedo'], 'pas'], ['Favoris', ['favs']], ['Coches des fiches', ['tasks']], ['Plan familial de mise en sûreté', ['pfms', 'pims']],
  ['Kit d\'urgence', ['kit']], ['Stock', ['stock', 'stockBase']]];
const BACKUP_KEYS = new Set(BACKUP_PARTS.flatMap(([, k]) => k));
function backupSummary(text) {
  let o;
  try { o = JSON.parse(text); } catch { return; }
  const L = o.local || {};
  const len = k => { try { const v = JSON.parse(L[k]); return Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : v ? 1 : 0; } catch { return L[k] ? 1 : 0; } };
  const traces = Object.keys((o.traces && o.traces.meta) || {}).length, jours = Object.keys((o.pas && o.pas.d) || {}).length;
  const rows = BACKUP_PARTS.map(([l, keys, java], i) => [i, t(l), java === 'traces' ? traces : java === 'pas' ? len('pedoSess') + jours : keys.reduce((n, k) => n + len(k), 0)]);
  const autres = Object.keys(L).filter(k => !BACKUP_KEYS.has(k) && !BACKUP_SKIP.test(k)).length;
  if (autres) rows.push(['r', t('Réglages et le reste'), autres]);
  const el = $('#bkload');
  if (!el) return;
  el.innerHTML = `<h2 class="wx-h">${t('Sauvegarde du {date}', { date: pedoWhen(o.date) })}</h2>
    <div class="plist">${rows.filter(([, , n]) => n).map(([i, l, n]) => `<label class="prow"><span>${l}<small>${n}</small></span><input type="checkbox" data-bk="${i}" checked></label>`).join('')}</div>
    <div class="actions"><button class="btn solid" id="bkgo">${t('Remplacer mes données')}</button></div>`;
  const coches = () => [...el.querySelectorAll('[data-bk]:checked')].map(c => c.dataset.bk);
  el.querySelectorAll('[data-bk]').forEach(c => c.onchange = () => { $('#bkgo').disabled = !coches().length; });
  armDelete($('#bkgo'), t('Remplacer mes données'), () => {
    const on = coches();
    if (!on.length) return;
    const parts = on.filter(i => i !== 'r').map(i => BACKUP_PARTS[i]);
    const javaOk = Sauvegarde.restoreParts ? Sauvegarde.restoreParts(parts.some(p => p[2] === 'traces'), parts.some(p => p[2] === 'pas')) : Sauvegarde.restore();
    if (!javaOk) return toast(t('Échec de l\x27import'));
    // Les données téléchargées sur ce téléphone sont gardées ; les parties cochées viennent de la sauvegarde.
    const keys = new Set(parts.flatMap(p => p[1]));
    const pris = k => !BACKUP_SKIP.test(k) && (keys.has(k) || on.includes('r') && !BACKUP_KEYS.has(k));
    Object.keys({ ...localStorage }).filter(pris).forEach(k => localStorage.removeItem(k));
    Object.entries(L).forEach(([k, v]) => { if (pris(k)) localStorage.setItem(k, v); });
    try { syncReminders(); } catch {}
    location.replace('#/');
    location.reload();
  });
}
window.onBackup = msg => {
  if (window.Sauvegarde && Sauvegarde.message) Sauvegarde.message();
  // Fichier importé : son résumé s'affiche sur la page Sauvegarde (rouverte si Offline a redémarré entre-temps).
  if (msg === 'import:1' && !$('#bkload')) { location.hash = '#/sauvegarde'; return setTimeout(() => window.onBackup(msg), 300); }
  if (msg === 'export:1') toast(t('Sauvegarde enregistrée'), true);
  else if (msg === 'export:0') toast(t('Échec de la sauvegarde'));
  else if (msg === 'import:0') toast(t('Fichier non reconnu'));
  else if (msg === 'import:1') backupSummary(Sauvegarde.loaded());
  else if (msg === 'folder:0') toast(t('Dossier non accessible'));
  else if (msg === 'folder:1') { 
    store.set('backupSig', null); backupAuto(); toast(backupOn() ? t('Sauvegarde automatique activée') : t('Dossier choisi'), true);
    if (location.hash === '#/sauvegarde') { renderBackup(); setTimeout(() => { if (location.hash === '#/sauvegarde' && !$('#bkgo')) renderBackup(); }, 1500); } else if (location.hash === '#/reglages') renderSettings();
  }
};

